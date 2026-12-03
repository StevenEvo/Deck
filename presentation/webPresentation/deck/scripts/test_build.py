"""Portable build regressions; run with python3 scripts/test_build.py."""
from contextlib import contextmanager
import json
from base64 import b64decode, b64encode
from pathlib import Path
import re
import shutil
import tempfile
import unittest
from unittest import mock
from build_deck import ASSETS, build, internal_fonts, lint, outline
from palettes import bridge_css, contrast_findings, contrast_ratio, load_registry
from apply_design import apply_design, write_design
from compare_deck import build_comparison


def frame(steps=0, cams='[[0,0,1]]', attrs='', inner='<h2 class="h">Frame.</h2>'):
    return f'<section class="frame" data-act="0" data-steps="{steps}" data-cams=\'{cams}\' {attrs}><div class="in">{inner}</div></section>'



@contextmanager
def sample_design():
    """A copy of the assets with one neutral extra design, `sample`: an internal and an open font,
    a title logo and narrow title widths. Tests use it instead of a bundled brand."""
    import apply_design as design_module
    import build_deck
    with tempfile.TemporaryDirectory() as temp:
        assets = Path(temp) / 'assets'
        shutil.copytree(ASSETS, assets)
        root = assets / 'design-artifacts' / 'sample'
        (root / 'fonts').mkdir(parents=True)
        (root / 'logos').mkdir()
        (root / 'fonts' / 'Sample-Regular.otf').write_bytes(b'internal font placeholder')
        (root / 'fonts' / 'SampleOpen-Regular.otf').write_bytes(b'open font placeholder')
        (root / 'logos' / 'mark.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>')
        manifest = json.loads((assets / 'design-artifacts/manifest.json').read_text(encoding='utf-8'))
        manifest['sample'] = {'titleMark': 'Sample', 'fontStack': ['Sample', 'Sample Open'], 'fonts': [
            {'family': 'Sample', 'file': 'sample/fonts/Sample-Regular.otf', 'weight': 400, 'style': 'normal', 'license': 'internal'},
            {'family': 'Sample Open', 'file': 'sample/fonts/SampleOpen-Regular.otf', 'weight': 400, 'style': 'normal', 'license': 'open'}],
            'files': {'title-logo': 'sample/logos/mark.svg'}}
        (assets / 'design-artifacts/manifest.json').write_text(json.dumps(manifest), encoding='utf-8')
        registry = json.loads((assets / 'palettes.json').read_text(encoding='utf-8'))
        loaded = load_registry(ASSETS / 'palettes.json')
        clean = next(key for key, entry in loaded.items() if entry['modes'] and not contrast_findings(loaded, [key]))
        registry['sample'] = {**registry[clean], 'label': 'Sample'}
        (assets / 'palettes.json').write_text(json.dumps(registry), encoding='utf-8')
        metrics = json.loads((assets / 'title-metrics.json').read_text(encoding='utf-8'))
        metrics['designs']['sample'] = [round(width * .5) for width in metrics['designs']['base']]
        (assets / 'title-metrics.json').write_text(json.dumps(metrics), encoding='utf-8')
        with mock.patch.object(build_deck, 'ASSETS', assets), mock.patch.object(design_module, 'ASSETS', assets):
            yield assets

class MotionValidationTests(unittest.TestCase):
    CONFIG = {'acts': [{'k': 'Prologue', 't': 'One'}]}

    def build(self, *frames, **config):
        return build(''.join(frames), {**self.CONFIG, **config})

    def test_new_transitions_and_motion_styles_are_accepted(self):
        for transition in ('glide', 'swoop', 'whip', 'zoom', 'wipe', 'iris'):
            self.build(frame(), frame(attrs=f'data-transition="{transition}"'), transition=transition, motion='dramatic')
        with self.assertRaisesRegex(ValueError, 'motion must be one of'):
            self.build(frame(), motion='wild')
        with self.assertRaisesRegex(ValueError, 'data-transition must be one of'):
            self.build(frame(), frame(attrs='data-transition="spin"'))

    def test_shot_objects_and_presets_are_checked(self):
        good = '[[0,0,1],{"move":"orbit-right","x":40,"ease":[0.2,0.8,0.2,1],"dur":1800,"drift":{"ms":9000,"s":0.03}},"dutch-left"]'
        self.build(frame(2, good))
        bad = {
            'unknown move': '[[0,0,1],"spin-around"]',
            'unknown shot key': '[[0,0,1],{"zoom":2}]',
            'roll must be between': '[[0,0,1],{"roll":40}]',
            'ease must be one of': '[[0,0,1],{"ease":"bouncy"}]',
            'cubic-bezier x values': '[[0,0,1],{"ease":[2,0,0.5,1]}]',
            'dur must be between': '[[0,0,1],{"dur":5}]',
            'must be a finite number': '[[0,0,1],{"x":"far"}]',
            'unknown drift key': '[[0,0,1],{"drift":{"speed":1}}]',
        }
        for message, cams in bad.items():
            with self.subTest(message=message), self.assertRaisesRegex(ValueError, message):
                self.build(frame(1, cams))

    def test_depth_masks_kinetic_type_and_odometers_are_checked(self):
        self.build(frame(inner='<p data-depth="0.3">a</p><i class="mk" data-mask="iris"></i><h2 class="kin" data-kin="decode">x</h2><b data-odo="12.5">0</b>'))
        for inner, message in (('<p data-depth="2">a</p>', 'data-depth must be between'),
                               ('<p data-depth="far">a</p>', 'data-depth must be a number'),
                               ('<i class="mk" data-mask="spiral"></i>', 'data-mask must be one of'),
                               ('<h2 class="kin" data-kin="shake">x</h2>', 'data-kin must be one of'),
                               ('<b data-odo="lots">0</b>', 'data-odo must be a number')):
            with self.subTest(message=message), self.assertRaisesRegex(ValueError, message):
                self.build(frame(inner=inner))

    def test_match_cuts_need_exactly_two_consecutive_frames(self):
        shared = lambda: '<div data-match="logo">x</div>'
        self.build(frame(inner=shared()), frame(inner=shared()))
        with self.assertRaisesRegex(ValueError, 'exactly two consecutive frames'):
            self.build(frame(inner=shared()), frame())
        with self.assertRaisesRegex(ValueError, 'exactly two consecutive frames'):
            self.build(frame(inner=shared()), frame(), frame(inner=shared()))
        with self.assertRaisesRegex(ValueError, 'exactly two consecutive frames'):
            self.build(frame(inner=shared()), frame(inner=shared()), frame(inner=shared()))

    def test_palette_ambient_cap_is_validated_and_embedded(self):
        registry = load_registry(ASSETS / 'palettes.json')
        custom = dict(registry['epam-ai'], label='Calm', ambient=0)
        out = build(frame(), {'acts': [{'k': 'A', 't': 'B'}], 'palettes': {'calm': custom}, 'palette': 'calm'})
        self.assertIn('"ambient": 0', out)
        for bad in (4, -1, True, 1.5, '2'):
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, 'ambient must be a whole number'):
                load_registry(ASSETS / 'palettes.json', {'calm': dict(custom, ambient=bad)})

    def test_python_and_runtime_motion_vocabularies_agree(self):
        import build_deck
        runtime = (ASSETS / 'runtime.js').read_text(encoding='utf-8')
        moves = re.search(r'const MOVES=\{(.*?)\};\nconst DRIFT', runtime, re.S)[1]
        self.assertEqual(set(re.findall(r"(?:^|,|\n)\s*'?([a-z][a-z-]*)'?:\{", moves)), set(build_deck.MOVE_PRESETS))
        eases = re.search(r'const EASES=\{(.*?)\};\nconst easeOf', runtime, re.S)[1]
        self.assertEqual(set(re.findall(r'(?:^|,|\n)\s*([a-z]+):', eases)), set(build_deck.EASE_NAMES))
        self.assertEqual(set(re.findall(r"'([a-z]+)'", re.search(r'const TRANSITIONS=new Set\(\[(.*?)\]\)', runtime)[1])), set(build_deck.TRANSITIONS))
        styles = re.search(r'const STYLES=\{(.*?)\};\nconst STYLE=', runtime, re.S)[1]
        self.assertEqual(set(re.findall(r'([a-z]+):\{', styles)), set(build_deck.MOTION_STYLES))
        css = (ASSETS / 'motion.css').read_text(encoding='utf-8')
        self.assertEqual(set(re.findall(r'data-mask="([a-z-]+)"', css)) | {'wipe-l'}, set(build_deck.MASKS))
        self.assertEqual(set(re.findall(r'data-kin="([a-z]+)"', css)) | {'chars'}, set(build_deck.KINETIC))


class MotionLintTests(unittest.TestCase):
    def test_lint_flags_runs_of_bold_motion_and_kinetic_overuse(self):
        from lint_deck import lint
        bold = ''.join(frame(attrs='data-transition="whip"') for _ in range(3))
        errors, warnings = lint(bold)
        self.assertEqual(errors, [])
        self.assertTrue(any('third frame in a row' in w for w in warnings))
        calm = frame(attrs='data-transition="whip"') + frame() + frame(attrs='data-transition="wipe"')
        self.assertFalse(any('in a row' in w for w in lint(calm)[1]))
        tilted = ''.join(frame(1, '[[0,0,1],"dutch-left"]') for _ in range(3))
        self.assertTrue(any('in a row' in w for w in lint(tilted)[1]))
        crowded = frame(inner='<h2 class="h kin">a.</h2><h3 class="kin">b</h3><p class="kin">c</p>')
        self.assertTrue(any('kinetic-type' in w for w in lint(crowded)[1]))


class BuildTests(unittest.TestCase):
    def test_decks_built_with_the_previous_engine_can_still_be_restyled(self):
        from apply_design import MOTION_FUNCTIONS, LEGACY_MOTION, function_block
        import hashlib
        legacy = json.loads((Path(__file__).parent / 'fixtures/legacy-motion-2.4.0.json').read_text(encoding='utf-8'))
        self.assertEqual(hashlib.sha256(json.dumps([legacy[n] for n in MOTION_FUNCTIONS]).encode()).hexdigest() in LEGACY_MOTION, True)
        deck = build((ASSETS / 'sources/starter.html').read_text())
        old = deck
        for name in MOTION_FUNCTIONS:
            old = old.replace(function_block(old, name), legacy[name])
        self.assertNotEqual(old, deck)
        restyled, details = apply_design(old, 'ah')
        self.assertTrue(details['framesByteIdentical'])
        self.assertIn('data-palette="ah"', restyled)

    def test_decks_built_with_the_2_5_0_engine_can_still_be_restyled(self):
        from apply_design import MOTION_FUNCTIONS, LEGACY_MOTION, function_block, motion_signature
        legacy = json.loads((Path(__file__).parent / 'fixtures/legacy-motion-2.5.0.json').read_text(encoding='utf-8'))
        deck = build((ASSETS / 'sources/starter.html').read_text())
        old = deck
        for name in MOTION_FUNCTIONS:
            old = old.replace(function_block(old, name), legacy[name])
        self.assertNotEqual(old, deck)
        self.assertIn(motion_signature(old), LEGACY_MOTION)
        design = [key for key in load_registry(ASSETS / 'palettes.json') if key != 'base'][0]
        restyled, details = apply_design(old, design)
        self.assertTrue(details['framesByteIdentical'])
        self.assertIn(f'data-palette="{design}"', restyled)
    def test_icon_references_expand_to_the_stored_svg_and_unknown_names_fail(self):
        from build_deck import expand_icons
        svg = (ASSETS / 'icons/azure-aks.svg').read_bytes()
        out = expand_icons('<image href="icon:azure-aks" width="18"/>')
        self.assertEqual(out, f'<image href="data:image/svg+xml;base64,{b64encode(svg).decode()}" width="18"/>')
        with self.assertRaisesRegex(ValueError, 'Unknown icon "icon:nope"'):
            expand_icons('<image href="icon:nope"/>')
        blueprint = (ASSETS.parent / 'archetypes/blueprint.html').read_text(encoding='utf-8')
        self.assertNotIn('base64', blueprint)
        acts = [{'k': f'Act {i}', 't': 'x'} for i in range(5)]
        self.assertEqual(build(blueprint, {'acts': acts}).count('data:image/svg+xml;base64,'), 8)

    def test_builder_rejects_cameras_that_do_not_match_steps(self):
        source = (ASSETS / 'sources/starter.html').read_text()
        broken = source.replace('data-steps="2" data-act="1" data-cams=\'[[0, 0, 1], [0, 0, 1], [0, 0, 1]]\'',
                                'data-steps="5" data-act="1" data-cams=\'[[0, 0, 1]]\'')
        self.assertNotEqual(broken, source)
        with self.assertRaisesRegex(ValueError, r'Frame 2: data-steps=5 needs 6 data-cams'):
            build(broken)
        # A finale frame may carry one extra trailing world shot.
        finale = source.replace('data-steps="1" data-act="2"', 'data-steps="1" data-finale data-act="2"')
        build(finale.replace('[[0, 0, 1], "world"]', '[[0, 0, 1], [0, 0, 1], "world"]'))

    def test_every_bundled_source_and_archetype_passes_the_contract_lint(self):
        from lint_deck import lint
        for path in [*(ASSETS / 'sources').glob('*.html'), *(ASSETS.parent / 'archetypes').glob('*.html')]:
            with self.subTest(path=path.name):
                self.assertEqual(lint(path.read_text(encoding='utf-8'))[0], [])

    def test_lint_flags_builds_beyond_data_steps_and_placeholders(self):
        from lint_deck import lint
        source = (ASSETS / 'sources/starter.html').read_text()
        errors, warnings = lint(source.replace('data-step="2"', 'data-step="9"'))
        self.assertTrue(any('beyond data-steps' in e for e in errors))
        self.assertTrue(any('placeholder' in w for w in warnings))
        _, warnings = lint('<section class="frame" data-steps="0"><h2 class="h">No stop</h2><p>\u2691 guess</p></section>')
        self.assertTrue(any('full stop' in w for w in warnings))
        self.assertTrue(any('unconfirmed' in w for w in warnings))

    def test_comparison_embeds_one_story_with_the_requested_designs(self):
        source = (ASSETS / 'sources/starter.html').read_text()
        registry = load_registry(ASSETS / 'palettes.json')
        custom = dict(registry['epam-ai'], label='Custom')
        config = {'title': 'Design & story </script>', 'palettes': {'custom': custom}}
        viewer = build_comparison(source, config, ['custom', 'ah-one-ai'])
        data = json.loads(re.search(r'id="comparison-data">(.*?)</script>', viewer)[1])
        self.assertEqual(data['designs'], ['custom', 'ah-one-ai'])
        deck = b64decode(data['deck']).decode()
        self.assertEqual(deck, build(source, config, comparison_designs=()))
        self.assertNotIn('data-design-artifacts="ah-one-ai"', deck)
        blank = json.loads(re.search(r'id="comparison-data">(.*?)</script>', build_comparison())[1])
        self.assertIsNone(blank['deck'])
        self.assertIn('data-design-artifacts="ah-one-ai"', b64decode(blank['artwork']).decode())

    def test_comparison_checks_design_subset_and_source_motion(self):
        source = build((ASSETS / 'sources/starter.html').read_text())
        with self.assertRaisesRegex(ValueError, 'Unknown design'):
            build_comparison(source, designs=['base', 'typo'])
        with self.assertRaisesRegex(ValueError, 'different designs'):
            build_comparison(source, designs=['base', 'base'])
        modified = source.replace('dur=to.dur||dur||(travel?2300:1150)', 'dur=to.dur||dur||(travel?2900:1150)')
        with self.assertRaisesRegex(ValueError, 'Custom motion'):
            build_comparison(modified)

    def test_theme_artifacts_follow_the_selected_design_on_build_and_restyle(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        artifacts = ASSETS / 'design-artifacts'
        masks = {'epam/logos/legacy-letters.png', 'epam/logos/legacy-brackets.png'}
        expected = {'base': set(), 'epam-official': masks, 'epam-ai': masks,
                    'epam-github': masks, 'ah-one-ai': set()}

        def payload(asset):
            return b64encode(asset.read_bytes()).decode('ascii')

        known = {str(asset.relative_to(artifacts)): payload(asset)
                 for asset in artifacts.rglob('*') if asset.suffix in {'.png', '.svg', '.ttf', '.otf'}}
        # A legacy deck can also carry a stock EPAM mask in its source CSS.
        old = known['epam/logos/legacy-letters.png']
        source = f'<style>.p-logo-l{{--m:url(data:image/png;base64,{old});background:var(--txt)}}</style>' + source
        previous = build(source, {'palette': 'ah-one-ai'})
        for design, files in expected.items():
            with self.subTest(design=design):
                rebuilt, _ = apply_design(previous, design)
                for output in (build(source, {'palette': design}), rebuilt):
                    self.assertEqual({name for name, data in known.items() if data in output}, files)
                previous = rebuilt

    def test_all_design_assets_survive_rebuild_and_restyle(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        registry = load_registry(ASSETS / 'palettes.json')
        manifest = json.loads((ASSETS / 'design-artifacts/manifest.json').read_text(encoding='utf-8'))
        designs = [key for key in registry if key != 'base']
        bundled, _ = apply_design(source, designs[0], all_design_assets=True)
        asset_styles = re.compile(r'<style[^>]+data-design-artifacts="([^"]+)"')
        self.assertEqual(asset_styles.findall(bundled), [key for key in designs if key in manifest])
        self.assertEqual(bundled, build(bundled))
        restyled, _ = apply_design(bundled, designs[-1])
        self.assertEqual(asset_styles.findall(restyled), asset_styles.findall(bundled))
        with self.assertRaisesRegex(ValueError, 'allDesignAssets must be boolean'):
            build(source, {'allDesignAssets': 'yes'})

    def test_design_application_preserves_content_cameras_and_world(self):
        world = {'finale': {'x': 4200, 'y': 2676, 's': .138},
                 'auras': [{'size': 1500, 'alpha': .07, 'color': '#FF4868'}]}
        source = build((ASSETS / 'sources/starter.html').read_text(), {'world': world})
        before = re.findall(r'<section\b.*?</section>', source, re.S)
        ids = set()
        designs = load_registry(ASSETS / 'palettes.json')
        for design in designs:
            output, details = apply_design(source, design)
            config = json.loads(output.split('id="deck-config">')[1].split('</script>')[0])
            self.assertEqual(re.findall(r'<section\b.*?</section>', output, re.S), before)
            self.assertEqual(config['world'], world)
            self.assertEqual(config['palette'], design)
            self.assertEqual(len(details['checkedMotionFunctions']), 11)
            ids.add(config['id'])
        self.assertEqual(len(ids), len(designs))

    def test_design_and_appearance_are_independent(self):
        source = build((ASSETS / 'sources/starter.html').read_text(), {'mode': 'dark'})
        _, keep = apply_design(source, 'epam-ai')
        output, recommended = apply_design(source, 'epam-ai', 'palette')
        again, explicit = apply_design(output, 'epam-official', 'light')
        self.assertEqual(keep['mode'], 'dark')
        self.assertEqual(recommended['mode'], 'light')
        self.assertEqual(explicit['mode'], 'light')
        back, _ = apply_design(again, 'epam-ai')
        config = lambda html: json.loads(html.split('id="deck-config">')[1].split('</script>')[0])
        self.assertEqual(config(back)['id'], config(output)['id'])

    def test_in_place_design_application_has_an_exact_backup(self):
        source = build((ASSETS / 'sources/starter.html').read_text())
        with tempfile.TemporaryDirectory() as temp:
            p = Path(temp) / 'my deck.html'
            p.write_bytes(source.encode())
            details = write_design(p, p, 'epam-official')
            self.assertEqual(Path(details['backup']).read_bytes(), source.encode())
            self.assertNotEqual(p.read_bytes(), source.encode())
            self.assertIn('data-palette="epam-official"', p.read_text())

    def test_custom_motion_or_scripts_are_not_silently_replaced(self):
        source = build((ASSETS / 'sources/starter.html').read_text())
        custom = source.replace('dur=to.dur||dur||(travel?2300:1150)', 'dur=to.dur||dur||(travel?2900:1150)')
        self.assertNotEqual(custom, source)
        for text in [custom, source.replace('</body>', '<script>window.customStory=true;</script></body>')]:
            with tempfile.TemporaryDirectory() as temp:
                p = Path(temp) / 'custom.html'
                p.write_text(text)
                with self.assertRaisesRegex(ValueError, 'Custom motion|Extra inline'):
                    write_design(p, p, 'epam-ai')
                self.assertEqual(p.read_text(), text)
                self.assertEqual(len(list(Path(temp).iterdir())), 1)

    def test_epam_graphic_colors_preserve_source_hexes_in_both_appearances(self):
        # Evidence: Presales theme1 accent2..6 and explicit AI-deck shape colors.
        expected = {'blue': '#418DFF', 'teal': '#107E8D', 'violet': '#8353D2',
                    'indigo': '#3055DA', 'cyan': '#009CBE'}
        registry = load_registry(ASSETS / 'palettes.json')
        for name in ['epam-official', 'epam-ai']:
            for mode, tokens in registry[name]['modes'].items():
                with self.subTest(palette=name, mode=mode):
                    for role, color in expected.items():
                        self.assertEqual(tokens[role], color)
                        self.assertEqual(tokens['brand-' + role], color)
                    self.assertTrue(all(tokens[role] in expected.values() for role in ['primary', 'secondary', 'tertiary', 'quaternary']))
    def test_text_contrast_variants_do_not_replace_graphics(self):
        source = '.example{color:var(--blue);background:var(--blue);fill:#62A0FF;stroke:#38E5CE}.caption{color:#62A0FF}'
        result = bridge_css(source)
        self.assertIn('color:var(--palette-ink-blue,var(--blue))', result)
        self.assertIn('background:var(--blue)', result)
        self.assertIn('fill:var(--palette-62a0ff,#62A0FF)', result)
        self.assertIn('stroke:var(--palette-38e5ce,#38E5CE)', result)
        self.assertIn('color:var(--palette-ink-blue,var(--palette-62a0ff,#62A0FF))', result)
        self.assertEqual(result, bridge_css(result))

    def test_palettes_rebuild_without_losing_selection_or_custom_definitions(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        registry = load_registry(ASSETS / 'palettes.json')
        custom = dict(registry['epam-ai'], label='Customer')
        for palette in [*registry, 'customer']:
            with self.subTest(palette=palette):
                first = build(source, {'palette': palette, 'palettes': {'customer': custom}})
                self.assertEqual(first, build(first))
                self.assertIn(f'data-palette="{palette}"', first)
                self.assertEqual(first.count('<section class="frame'), 3)

    def test_invalid_palette_does_not_silently_build_the_wrong_brand(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        for config in [{'palette': 'epma'}, {'mode': 'grey'}, {'palettes': {'base': {}}},
                       {'palettes': {'customer': {'label': 'Customer', 'defaultMode': 'dark', 'treatment': 'solid', 'modes': {'dark': {}, 'light': {}}}}}]:
            with self.subTest(config=config), self.assertRaises(ValueError):
                build(source, config)

    def test_color_bridge_preserves_artwork_selectors_and_fallbacks(self):
        source = '[fill="#38E5CE"]{color:#38E5CE;background:rgba(56,229,206,.4);mask:url("data:image/svg+xml,#38E5CE")}'
        result = bridge_css(source)
        self.assertIn('[fill="#38E5CE"]', result)
        self.assertIn('url("data:image/svg+xml,#38E5CE")', result)
        self.assertIn('var(--palette-38e5ce,#38E5CE)', result)
        self.assertEqual(result, bridge_css(result))

    def test_rebuild_is_stable_and_preserves_legacy_frames(self):
        source = '<style>\n.custom { color: red; }\n</style>' + (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        first = build(source, {'id': 'regression', 'finale': {'text': 'Closing'}})
        self.assertEqual(first, build(first))
        self.assertEqual(first.count('<section class="frame'), 3)
        self.assertIn('data-cams=\'[[0, 0, 1], "world"]\'', first)
        self.assertIn('class="frame a-title"', first)

    def test_json_survives_html_delimiters(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        title = 'Demo </script><script> & quoted "title"'
        output = build(source, {'title': title})
        payload = output.split('<script type="application/json" id="deck-config">', 1)[1].split('</script>', 1)[0]
        self.assertEqual(json.loads(payload)['title'], title)

    def test_invalid_waffle_cannot_misrepresent_the_total(self):
        source = '''<div id="stage" data-acts='[{"k":"Act I"}]'></div>
        <section class="frame"><div class="cd-waffle" data-parts='[{"v":80},{"v":40}]'></div></section>'''
        with self.assertRaisesRegex(ValueError, 'Waffle values'):
            build(source)

    def test_all_archetypes_build_with_the_same_assets(self):
        archetypes = sorted((ASSETS.parent / 'archetypes').glob('*.html'))
        source = '<div id="stage"></div>' + '\n'.join(p.read_text(encoding='utf-8') for p in archetypes)
        output = build(source, {'acts': [{'k': str(i)} for i in range(6)]})
        self.assertEqual(output.count('<section class="frame'), len(archetypes))

    def test_roadmap_rejects_an_item_outside_the_displayed_period(self):
        source = (ASSETS.parent / "archetypes/roadmap.html").read_text(encoding="utf-8")
        source = source.replace('"t":"2027-06-08"', '"t":"2027-07-08"')
        with self.assertRaisesRegex(ValueError, "must fit the date range"):
            build(source, {"acts": [{"k": "Plan"}]})

    def test_bridge_rejects_a_change_without_a_numeric_value(self):
        source = (ASSETS.parent / "archetypes/bridge.html").read_text(encoding="utf-8")
        source = source.replace('"v":-32', '"v":"unknown"')
        with self.assertRaisesRegex(ValueError, "needs a finite number"):
            build(source, {"acts": [{"k": "Results"}]})

    def test_backup_links_and_questions_survive_design_application(self):
        source = '<section class="frame"><button data-goto="method">Show</button></section>'
        source += '<section class="frame" id="method" data-backup><h2>Method</h2></section>'
        config = {"acts": [{"k": "Story"}], "talk": {"qa": [{"question": "How?", "goto": "method"}]}}
        output, _ = apply_design(build(source, config), "epam-ai")
        self.assertIn(source.split("</section>")[0] + "</section>", output)
        self.assertIn('id="method" data-backup', output)
        self.assertIn('"goto": "method"', output)

    def test_backup_targets_cannot_point_to_a_main_frame(self):
        source = '<section class="frame" id="story"></section>'
        config = {"acts": [{"k": "Story"}], "talk": {"qa": [{"question": "How?", "goto": "story"}]}}
        with self.assertRaisesRegex(ValueError, "does not match a backup frame id"):
            build(source, config)

    def test_world_metadata_survives_rebuild(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        world = {'finale': {'x': 4200, 'y': 2676, 's': .138},
                 'thread': 'M800,450 L8480,450', 'showActsOnZoom': True,
                 'minimap': {'viewBox': [-200, -300, 8900, 4400], 'radius': 60},
                 'auras': [{'size': 1500, 'alpha': .07, 'color': 'teal'}]}
        output = build(source, {'world': world})
        payload = output.split('<script type="application/json" id="deck-config">', 1)[1].split('</script>', 1)[0]
        self.assertEqual(json.loads(payload)['world'], world)
        self.assertEqual(output, build(output))

    def test_invalid_world_geometry_is_rejected(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        for world in [{'finale': {'x': 0, 'y': 0, 's': 0}},
                      {'minimap': {'viewBox': [0, 0, -1, 900]}},
                      {'auras': [{'size': 1500, 'alpha': 2, 'color': 'teal'}]}]:
            with self.subTest(world=world), self.assertRaises(ValueError):
                build(source, {'world': world})


    def gallery_source(self):
        directory = ASSETS.parent / 'archetypes'
        names = ('option-grid', 'process', 'kpi', 'table')
        return '\n'.join((directory / f'{n}.html').read_text(encoding='utf-8') for n in names) + '\n' + \
            (ASSETS / 'sources/qa-appendix.html').read_text(encoding='utf-8')

    def test_audience_build_drops_notes_talk_and_presenter(self):
        source = self.gallery_source()
        config = {'acts': [{'k': 'Gallery', 't': 'Archetypes'}],
                  'talk': {'qa': [{'question': 'What does the pilot review depend on?',
                                   'answer': 'Show the two inputs to the review.', 'goto': 'pilot-dependencies'}],
                           'prep': ['Rehearse the pilot numbers with finance first.'], 'minutes': 10}}
        presenter = build(source, config)
        shared = build(source, config, audience=True)
        self.assertIn('<aside class="notes">', presenter)
        self.assertNotIn('<aside class="notes">', shared)
        data = json.loads(re.search(r'id="deck-config">(.*?)</script>', shared, re.S)[1])
        self.assertNotIn('talk', data)
        self.assertIs(data['audience'], True)
        for text in ('Show the two inputs to the review.', 'Rehearse the pilot numbers'):
            self.assertNotIn(text, shared)
        self.assertEqual(shared.count('<section class="frame'), presenter.count('<section class="frame'))
        self.assertIn('id="pilot-dependencies"', shared)

    def test_audience_build_strips_comments_and_cues_and_refuses_hidden_notes(self):
        frame = ('<section class="frame" data-act="0" data-steps="1"{extra}><div class="in"><h2 class="h">A claim '
                 'that holds up well.</h2><!-- remember the budget row --><p data-step="1">Shown</p></div>'
                 '<aside class="notes"><p data-cue="Pause here">Mention the confidential budget figure now.</p></aside></section>')
        config = {'acts': [{'k': 'A'}]}
        shared = build(frame.format(extra=''), config, audience=True)
        for leftover in ('remember the budget', 'data-cue', 'confidential budget'):
            self.assertNotIn(leftover, shared)
        leaky = frame.format(extra=' data-title="Mention the confidential budget figure now."')
        with self.assertRaisesRegex(ValueError, 'Audience build stopped'):
            build(leaky, config, audience=True)
        self.assertIn('confidential budget', build(leaky, config))

    def test_lint_reports_the_build_contract(self):
        def frame(attrs, body='', notes=''):
            return (f'<section class="frame a-split" data-act="0" {attrs}><div class="in">'
                    f'<h2 class="h">Every team ships on one paved road.</h2>{body}</div>{notes}</section>')
        source = '\n'.join([
            frame('data-steps="2" data-minutes="2"', '<p data-step="1">a</p><p data-step="3">b</p>'),
            frame('data-steps="3"', '<p data-step="1">a</p><p data-step="2">b</p>',
                  '<aside class="notes"><p>zero</p><p data-beat="5">late</p></aside>'),
            frame('data-steps="1" data-cams=\'[[0,0,1],[0,0,1],[0,0,1]]\'', '<p data-step="1">a</p>'),
        ])
        found = '\n'.join(lint(source, {'acts': [{'k': 'Prologue'}, {'k': 'Act I'}, {'k': 'Epilogue'}]}))
        self.assertIn('Frame 01', found)
        self.assertIn('data-steps is 2, so build 3 never shows', found)
        self.assertIn('Frame 02 (Every team ships on one paved road.): build 3 changes nothing', found)
        self.assertIn('notes for build 5 but the last build is 3', found)
        self.assertIn('data-cams has 3 entries but the frame has 2 positions', found)
        self.assertIn('same archetype as the frame before (a-split)', found)
        self.assertIn('data-minutes is set on 1 of 3 main frames; missing on 02, 03', found)
        self.assertIn('1 act between Prologue and Epilogue', found)

    def test_lint_is_quiet_on_a_clean_frame_and_skips_runtime_components(self):
        clean = ('<section class="frame" data-act="0" data-steps="2"><div class="in"><h2 class="h">Every team ships on '
                 'one paved road.</h2><p data-step="1">a</p><p data-hl="2">b</p></div></section>')
        acts = {'acts': [{'k': 'Act I'}, {'k': 'Act II'}]}
        self.assertEqual(lint(clean, acts), [])
        dynamic = clean.replace('<p data-hl="2">b</p>', '<div class="cd-line" data-series="[]"></div>').replace(
            'data-steps="2"', 'data-steps="3"')
        self.assertEqual(lint(dynamic, acts), [])
    def test_lint_warns_about_titles_that_need_three_lines(self):
        def opening(title, cls='a-title', tag='h1 class="p-gov"', style=''):
            return (f'<section class="frame {cls}" data-act="0" data-steps="0"{style}><div class="in">'
                    f'<div class="p-title"><{tag}>{title}</{tag.split()[0]}></div></div></section>')
        acts = {'acts': [{'k': 'Act I'}, {'k': 'Act II'}]}
        long = 'An Extremely Long Opening Title That Really Should Be Rewritten By The Author Today'
        two = 'The Very Long Governance Title For Everyone'
        self.assertIn('needs three lines', '\n'.join(lint(opening(long), acts)))
        self.assertEqual(lint(opening(two), acts), [])  # two lines at the smallest size are allowed
        with sample_design():
            self.assertEqual(lint(opening(long), {**acts, 'palette': 'sample'}), [])  # condensed display face
        self.assertIn('needs three lines', '\n'.join(lint(opening(two, 'pt-horizon', 'div class="mega"', ' style="--fs:400px"'), acts)))
        self.assertIn('needs three lines', '\n'.join(lint(opening('Short<br>Title<br>Here'), acts)))  # authored breaks count

    def test_outline_numbers_frames_like_the_presenter(self):
        source = (ASSETS / 'sources/example.html').read_text(encoding='utf-8')
        config = json.loads((ASSETS / 'sources/example.json').read_text(encoding='utf-8'))
        rows = outline(source, config).splitlines()
        self.assertTrue(rows[0].startswith('#'))
        self.assertIn('Act I · The people', rows[3])
        self.assertRegex(rows[3], r'^02 .*a-venn .*Every enterprise build answers to three groups\. +4$')
        self.assertRegex(rows[14], r'^13 .* 2 \(finale\)$')
        self.assertEqual(rows[-1], '13 main frames, 60 positions (frame × build)')
        appendix = outline((ASSETS / 'sources/qa-appendix.html').read_text(encoding='utf-8'), {'acts': [{'k': 'Q&A'}]})
        self.assertIn('B2', appendix)
        self.assertTrue(appendix.endswith('0 main frames, 2 Q&A backups, 3 positions (frame × build)'))
    def test_bundled_palettes_meet_text_contrast(self):
        registry = load_registry(ASSETS / 'palettes.json')
        self.assertEqual(contrast_findings(registry, ['base']), [])
        self.assertTrue(all(line.split('/')[0] in registry for line in contrast_findings(registry)))
        self.assertAlmostEqual(contrast_ratio('#000000', '#FFFFFF'), 21, places=3)
        self.assertAlmostEqual(contrast_ratio('#777777', '#FFFFFF'), 4.48, places=2)

    def test_contrast_flags_weak_text_and_suggests_an_ink_token(self):
        registry = load_registry(ASSETS / 'palettes.json')
        weak = json.loads(json.dumps(next(entry for entry in registry.values() if 'light' in entry['modes'])))
        light = weak['modes']['light']
        light['txt2'] = '#9AA3B0'
        light['amber'] = '#FFD24D'
        light.pop('amber-ink', None)
        light['on-teal'] = light['teal']
        found = '\n'.join(contrast_findings({**registry, 'weak': weak}, ['weak']))
        self.assertIn('weak/light: txt2 #9AA3B0 on void', found)
        self.assertIn('amber #FFD24D as text', found)
        self.assertIn('add amber-ink as its text shade', found)
        self.assertIn('on-teal', found)
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        warnings = lint(source, {'palette': 'weak', 'palettes': {'weak': weak}})
        self.assertTrue(any(w.startswith('Contrast: weak/light: txt2') for w in warnings))
    def test_audience_copy_leaves_out_internal_fonts_unless_kept(self):
        source = (ASSETS / 'sources/starter.html').read_text(encoding='utf-8')
        internal, shared_face = '@font-face{font-family:"Sample"', '@font-face{font-family:"Sample Open"'
        with sample_design():
            full = build(source, {'palette': 'sample'})
            self.assertEqual((full.count(internal), full.count(shared_face)), (1, 1))
            shared = build(source, {'palette': 'sample'}, audience=True)
            self.assertEqual((shared.count(internal), shared.count(shared_face)), (0, 1))
            self.assertIn('--disp:"Sample","Sample Open",\'Archivo\'', shared)
            kept = build(source, {'palette': 'sample'}, audience=True, keep_internal_fonts=True)
            self.assertEqual(kept.count(internal), 1)
            self.assertEqual(internal_fonts(['sample']), ['Sample-Regular.otf'])
        self.assertEqual(internal_fonts(['base']), [])

if __name__ == '__main__':
    unittest.main()
