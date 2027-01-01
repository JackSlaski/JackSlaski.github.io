// Weapon builder: the crafting system from Recoil Works, rebuilt for the web.
// The chassis, parts, and stat changes come from the game's own data tables, and run through the same
// calculation (slot by slot, in order, rounding the clip up). The range is a 2D version of the game's, using
// behaviour values from its Blueprints. Recoil feel, burst gaps, and overheating are approximations.
// Eight parts use the design document's values, because their table entry has a slip (e.g. adding 0.96 fire rate
// instead of multiplying by it): Weighted, Precision, Ricochet, Dampening (launcher), Exhaust Port,
// Full Auto (launcher), Wide, and Siphon.
(() => {
  const root = document.querySelector('[data-game="weapon-builder"]');
  if (!root) return;

  // each part is [name, stat changes, description]. D damage, R range, F fire rate, L reload, A accuracy, S stability, C clip
  const CHASSIS = {
    Rifle: {
      about: "Time-tested chassis that shoots cased bullets.",
      base: { D: 8, R: 125, F: 12.5, L: 1.5, A: 80, S: 43, C: 50 },
      slots: {
        Stock: [
          ["Standard", "", "Baseline stock with no specialist strengths or weaknesses."],
          ["Dampening", "D*0.97 F*0.94 L+0.1 A+1 S+12", "Weighted stock that improves recoil control and stability, but slightly reduces damage output, firing speed, and reload speed."],
          ["Aluminium", "R*0.97 L*0.9 A+5 S-9", "Lightweight stock that improves reload speed and accuracy, but sacrifices stability and slightly reduces effective range."],
          ["Weighted", "D*0.98 F*0.96 L+0.2 A+2 S+16", "Heavy reinforced stock built for maximum weapon control, improving stability and accuracy at the cost of reload speed, firing speed, and handling weight."],
          ["Skeleton", "R*0.95 F*1.04 L*0.86 A-2 S-12", "Stripped lightweight stock that improves reload speed and firing responsiveness, but reduces precision, range, and stability."],
          ["Precision", "R*1.08 F*0.96 L+0.15 A+8 S-4", "Stabilised stock for deliberate ranged shots, improving range and accuracy while slightly slowing fire rate and reload speed."],
        ],
        Barrel: [
          ["Assault", "", "Standard all-round rifle barrel with balanced performance and no specialised trade-offs."],
          ["Light Assault", "D*0.82 R*0.75 F*1.35 A-4 S-5", "Shorter barrel that raises fire rate for close to medium range pressure, but lowers damage, range, accuracy, and stability."],
          ["Gatling", "D*0.7 R*0.82 F*1.75 L+0.2 A-12 S-14", "High-output barrel built for sustained rapid fire, sacrificing damage, range, accuracy, stability, and reload speed."],
          ["LMG", "D*1.3 R*1.1 F*0.75 L+0.25 A-5 S-10 C*1.2", "Heavy barrel for sustained fire, increasing damage, range, and magazine capacity at the cost of firing speed, reload speed, and handling."],
          ["Tight Scatter", "D*1.55 R=55 F*0.68 L+0.1 A-35 S-22 C*0.85", "Tight shotgun-style barrel that fires a controlled pellet spread, offering strong close-range damage with better reach than wider scatter variants."],
          ["Scatter", "D*1.75 R=38 F*0.35 L+0.15 A-55 S-30 C*0.75", "Shotgun-style barrel that splits each shot into a wide pellet spread, offering high close-range damage with poor range and control."],
          ["Wide Scatter", "D*1.9 R=26 F*0.48 L+0.2 A-70 S-38 C*0.7", "Extreme scatter barrel that fires a very wide pellet spread for heavy point-blank damage, but performs poorly at range."],
          ["Marksman", "D*1.35 R*1.85 F*0.35 L+0.15 A+8 S-8 C*0.75", "DMR-style barrel built for precise medium-to-long-range shots, increasing damage, range, and accuracy while heavily reducing fire rate."],
          ["Sniper", "D*1.75 R*3.2 F=2 L+0.25 A+7 S-18 C*0.35", "Long precision barrel designed for high-damage long-range shots, with low fire rate, reduced capacity, and weaker handling."],
        ],
        Trigger: [
          ["Full Auto", "", "Default automatic trigger that fires continuously while held, offering reliable sustained fire with no stat changes."],
          ["Semi Auto", "D*1.18 F*0.95 A+6 S+7", "Single-shot trigger that rewards deliberate fire with higher damage, accuracy, and stability."],
          ["2-Round Burst", "D*1.1 F*0.9 A+5 S+5", "Controlled burst trigger that fires two rounds per pull, improving damage and control while lowering sustained fire rate."],
          ["3-Round Burst", "D*1.06 F*0.86 A+4 S+3", "Burst trigger that fires three rounds per pull, offering controlled burst damage with reduced sustained fire rate."],
          ["Spooling", "D*0.85 F*1.05 L+0.25 A-5 S-10 C*1.1", "Spin-up trigger that ramps into sustained fire, trading immediate power, accuracy, and stability for extended firing pressure."],
        ],
        Magazine: [
          ["Standard", "", "Standard magazine with balanced capacity, reload speed, and handling."],
          ["Shell Loading", "D*1.15 R*0.92 F*0.75 L=0.25 A-2 S-4 C=15", "Individual shell-loading system that increases shot power but reduces capacity, fire rate, range, and handling."],
          ["Lightweight", "D*0.98 F*1.03 L*0.82 A+1 S+4 C*0.72", "Compact magazine that improves reload speed, firing responsiveness, and handling, but holds fewer rounds."],
          ["High Capacity", "D*0.92 L*1.35 A-2 S-5 C*1.6", "Extended magazine that greatly increases capacity, but adds weight, slows reloads, and slightly reduces damage and control."],
          ["Bolt Action", "D*1.75 R*1.15 F=1 L*0.4 A+10 S-8 C=1", "Single-shot loading system that greatly increases damage, range, and accuracy, but limits the weapon to one round at a time."],
        ],
        Payload: [
          ["Slug", "", "Standard direct-impact round with no elemental effect or stat trade-off."],
          ["Electric", "D*0.5 R*0.95 S-2", "Low-damage conductive round that chains electricity between nearby enemies."],
          ["Fire", "D*0.88 R*0.92 S-1", "Incendiary round that sacrifices direct power and range to ignite enemies over time."],
          ["Freeze", "D*0.78 F*0.95 S-1", "Cryogenic round that lowers direct damage and fire rate to slow or freeze enemies."],
          ["Ricochet", "D*0.8 R*0.65 A-3 S-2", "Deflected round that can bounce once from solid surfaces, trading damage, range, and control for angled shots."],
        ],
      },
    },
    Launcher: {
      about: "Heavy explosive weapon that fires large projectile shells.",
      base: { D: 60, R: 100, F: 1.35, L: 1.7, A: 78, S: 30, C: 1 },
      slots: {
        Stock: [
          ["Standard", "", "Baseline launcher stock with no specialist strengths or weaknesses."],
          ["Dampening", "D*0.96 F*0.93 L+0.1 A+1 S+12", "Weighted stock that improves recoil control and stability, but slightly reduces damage output, firing speed, and reload speed."],
          ["Aluminium", "R*0.96 L*0.88 A+5 S-9", "Lightweight stock that improves reload speed and accuracy, but sacrifices stability and slightly reduces effective range."],
          ["Exhaust Port", "D*0.93 F*0.9 L+0.25 A+3 S+20", "Heavy vented stock that greatly reduces recoil and improves sustained control, but lowers damage, firing speed, and reload responsiveness."],
        ],
        Barrel: [
          ["Cage", "", "Standard lightweight launcher cage with balanced performance and no specialised trade-offs."],
          ["Double Barrel", "D*0.82 F*0.95 L+0.35 A-1 S-5 C=2", "Two-rocket barrel that increases loaded firepower and reduces the need to reload after every shot, but lowers damage per rocket and slightly reduces control."],
          ["Triple Barrel", "D*0.72 F*0.9 L+0.65 A-2 S-8 C=3", "Three-rocket barrel designed for short supporting salvos, trading individual rocket damage, firing speed, reload speed, and handling for greater loaded capacity."],
          ["Quad Barrel", "D*0.64 F*0.85 L+0.95 A-3 S-11 C=4", "Four-rocket barrel built for sustained area pressure, offering a large loaded reserve at the cost of substantially weaker rockets and heavier handling."],
          ["Penta Barrel", "D*0.58 F*0.8 L+1.25 A-4 S-14 C=5", "Five-rocket barrel for prolonged support fire, greatly increasing capacity while reducing per-shot power, firing speed, reload speed, accuracy, and stability."],
          ["Hexa Barrel", "D*0.54 F*0.75 L+1.55 A-5 S-17 C=6", "Six-rocket barrel that provides the greatest area-denial capacity, but has the weakest individual rockets, slowest sustained handling, and longest reload."],
        ],
        Trigger: [
          ["Semi Auto", "", "Default launcher trigger that fires one rocket per press, offering reliable shot control and deliberate projectile placement with no specialised trade-offs."],
          ["Full Auto", "D*0.9 F*1.2 L+0.1 A-3 S-6", "Automatic trigger designed for sustained supporting fire, increasing firing speed at the cost of individual rocket damage, reload speed, accuracy, and stability."],
          ["2-Round Burst", "D*0.92 F*0.9 A+3 S+4", "Controlled trigger that launches two rockets per pull, providing immediate area pressure while reducing damage per rocket and sustained firing speed."],
          ["3-Round Burst", "D*0.84 F*0.84 A+2 S+2", "Each trigger press fires three shots."],
        ],
        Payload: [
          ["Slug", "", "Standard high-explosive payload with no elemental effect or stat trade-off."],
          ["Electric", "D*0.55 R*0.9 F*0.95 S-2", "Low-damage conductive payload that chains electricity between nearby enemies, extending the launcher's group-damage potential."],
          ["Fire", "D*0.78 R*0.92 S-1", "Incendiary payload that sacrifices immediate explosion damage and effective range to ignite enemies and apply damage over time."],
          ["Freeze", "D*0.65 R*0.95 F*0.92 S-1", "Cryogenic payload that greatly lowers direct damage and slightly reduces firing speed in exchange for slowing or freezing groups of enemies."],
        ],
        Propulsion: [
          ["Rocket", "", "Standard rocket propulsion that sends projectiles forward in a predictable straight line."],
          ["Lobbed", "D*0.95 R*0.85 A-3 S+2", "Arcing propulsion that allows rockets to travel over cover and reach protected areas, but reduces direct damage, range, and precision."],
          ["Super Slow", "D*1.35 R*0.9 F*0.85 L+0.2 A+2 S-4", "Very slow projectile that deals considerably more damage, but is easier to avoid and reduces firing speed, range, and reload responsiveness."],
          ["Turbo Rocket", "D*0.82 R*1.15 A+5 S-6", "High-velocity rocket that reaches distant targets quickly and more reliably, but sacrifices damage and recoil control."],
          ["Scuttle", "D*1.15 R*0.8 F*0.9 A-4 S-2", "Ground-crawling rocket that approaches enemies along surfaces, offering increased damage in exchange for reduced range, firing speed, and reliable placement."],
          ["Corkscrew", "D*1.05 R*0.9 A-10 S-4", "Spiralling rocket that follows an evasive corkscrew path, making its approach harder to predict but reducing range, accuracy, and stability."],
        ],
        Shell: [
          ["Impact", "", "Standard metal shell that uses the selected detonator without adding another specialist behaviour."],
          ["Bouncing", "D*0.9 R*0.9 A-3 S-2", "Rubberised shell that bounces once from a surface, enabling indirect attacks at the cost of damage, range, accuracy, and stability."],
          ["Sticky", "D*0.85 R*0.9 F*0.95 L+0.1 A-2 S-2", "Adhesive shell that sticks to surfaces and enemies, enabling traps and delayed attacks while reducing damage, range, firing speed, and handling."],
          ["Rebounding", "D*0.72 R*0.75 F*0.9 L+0.15 A-7 S-4", "Highly elastic shell that rebounds four times before becoming eligible to detonate, creating unpredictable indirect pressure with major damage and control penalties."],
        ],
        Detonator: [
          ["Contact", "", "Standard detonator that explodes when the shell completes its valid contact behaviour."],
          ["Proximity", "D*0.78 R*0.95", "Automatic detonator that explodes near an enemy, reducing the need for a direct hit but substantially lowering damage."],
          ["Timed", "D*0.92 R*0.95 L+0.1", "Delayed detonator that explodes three seconds after launch, supporting traps and area denial while reducing immediate combat effectiveness."],
          ["Manual", "D*0.9 F*0.95 L+0.15", "Remote detonator that allows the player to choose when the projectile explodes, enabling controlled airbursts and traps at the cost of damage and firing responsiveness."],
        ],
      },
    },
    Beam: {
      about: "High-tech chassis that shoots a continuous beam of energy.",
      base: { D: 2, R: 100, F: 35, L: 2.5, A: 95, S: 70, C: 150 },
      slots: {
        Stock: [
          ["Standard", "", "A balanced stock offering dependable accuracy and stability without specialising in any one area."],
          ["Anchor", "D*0.96 F*0.94 L+0.2 A+1 S+18", "A heavily reinforced stock that greatly improves beam stability during sustained fire, but reduces damage output, firing speed, and cooling responsiveness."],
          ["Precision", "R*1.15 F*0.93 L+0.1 A+5 S-8", "A carefully calibrated stock that improves accuracy and effective range, but lowers firing speed and provides less control during prolonged firing."],
          ["Lightweight", "D*0.95 R*0.95 F*1.06 L*0.84 A-3 S-14", "A stripped-back stock that improves firing responsiveness and allows cooling to begin sooner, but reduces range, accuracy, stability, and damage per tick."],
          ["Thermal", "D*0.98 F*0.96 L+0.3 A-2 S-5 C*1.3", "A heat-resistant stock that supports longer periods of continuous fire, but adds weight, delays cooling, and slightly reduces damage and beam control."],
        ],
        Emitter: [
          ["Standard", "", "A reliable general-purpose emitter with balanced damage, range, firing speed, and beam control."],
          ["Overcharged", "D*1.3 R*0.92 F*0.85 L+0.25 A-4 S-10 C*0.85", "Forces additional energy through the beam for greater damage per tick, but reduces range, firing speed, thermal capacity, cooling responsiveness, and beam control."],
          ["Long Range", "D*1.1 R*1.6 F*0.78 L+0.15 A+3 S-6 C*0.9", "Projects a concentrated beam over much greater distances, slightly increasing damage and accuracy while sacrificing firing speed, thermal capacity, cooling responsiveness, and sustained control."],
          ["Stabilised", "D*0.9 R*1.05 F*0.95 A+3 S+16", "Produces an exceptionally controlled beam with improved accuracy and stability, but lowers damage output and firing speed."],
          ["Efficient", "D*0.88 R*0.95 F*0.95 L*0.9 A+1 S+5 C*1.2", "Uses lower-energy output to support longer periods of continuous fire and faster cooling recovery, but reduces damage, range, and firing speed."],
        ],
        Regulator: [
          ["Continuous", "", "Standard regulator that maintains a consistent beam while the trigger is held, offering balanced damage output and heat consumption."],
          ["Accelerated", "D*0.8 R*0.95 F*1.35 L*0.9 A-2 S-8", "Processes energy into smaller damage ticks at a much faster rate, creating stronger immediate pressure but consuming heat more quickly and reducing range and beam control."],
          ["Heavy-Cycle", "D*1.5 R*1.05 F*0.6 L+0.3 A+2 S+6 C*0.75", "Releases slower, heavier damage ticks with improved precision and greater power per unit of heat, but reduces immediate damage output and lowers maximum heat capacity."],
          ["Burst", "D*1.35 L+0.15 A+2 S+3 C*0.9", "Divides continuous output into repeating high-power beam pulses, providing strong short windows of damage and improved control at the cost of lower sustained pressure and reduced heat capacity."],
          ["Escalating", "D*0.85 L+0.25 A-3 S-10 C*1.1", "Gradually increases beam power while firing continuously, beginning with weaker output and poor control before reaching its maximum damage after sustained use."],
        ],
        Lens: [
          ["Clear", "", "Projects a single uninterrupted beam directly towards the target with no additional behaviour."],
          ["Focused", "D*1.25 R*1.5 F*0.76 L+0.15 A+4 S+5 C*0.85", "Compresses the beam into a narrow, high-intensity stream with improved damage, range, accuracy, and stability, but lowers firing speed, delays cooling, and reduces heat capacity."],
          ["Wide", "D*0.84 R*0.72 F*0.96 L+0.1 A-10 S-7 C*0.9", "Expands the beam into a broader energy stream that is easier to keep on moving targets, but sacrifices damage, range, precision, stability, and heat efficiency."],
          ["Prism", "D*0.9 R*0.78 F*0.9 L+0.2 A-14 S-11 C*0.85", "Splits the primary beam into three weaker beams, providing wider coverage and improved close-range crowd pressure at the cost of range, accuracy, stability, and thermal efficiency."],
          ["Reflector", "D*0.9 R*0.88 F*0.95 L+0.15 A-3 S-5 C*0.95", "Allows the beam to reflect continuously from the surfaces it strikes, creating opportunities to attack around cover at the cost of direct damage, range, control, and cooling responsiveness."],
          ["Piercing", "D*0.86 R*1.1 F*0.82 L+0.2 A+1 S-6 C*0.82", "Maintains the beam after striking an enemy, allowing it to damage additional targets positioned behind them, but reduces damage output, firing speed, heat capacity, and sustained control."],
        ],
        Cooling: [
          ["Standard", "", "A balanced cooling assembly with dependable heat capacity, cooling delay, and recovery speed."],
          ["Expanded Sink", "F*0.95 L+0.5 S-3 C*1.35", "Adds a much larger thermal reserve for longer periods of uninterrupted firing, but increases cooling delay, adds weight, and slightly reduces firing speed and sustained control."],
          ["Rapid Vent", "D*0.95 R*0.95 F*0.95 L*0.65 A-1 S-5 C*0.75", "Uses aggressive venting channels to begin cooling sooner and remove heat very quickly, but substantially reduces thermal capacity and slightly weakens output and beam control."],
          ["Responsive Sink", "F*1.03 L*0.45 A+1 S+3 C*0.9", "Begins cooling after very short pauses, making it ideal for controlled bursts and frequent trigger releases, but removes heat slowly and carries a smaller thermal reserve."],
          ["Phase-Change", "F*0.9 L+1.25 A+1 S+5 C*0.85", "Holds heat during a lengthy stabilisation period before rapidly purging it through a phase-change coolant system, rewarding committed firing cycles but responding poorly to short pauses."],
        ],
        Payload: [
          ["Raw Energy", "", "Channels unmodified energy directly into the target, providing the highest reliable direct damage with no additional elemental effect."],
          ["Electric", "D*0.45 R*0.95 F*0.9 S-3 C*0.85", "Converts the beam into conductive energy that chains between nearby enemies, greatly improving group pressure at the cost of direct damage, firing speed, thermal capacity, and sustained control."],
          ["Fire", "D*0.72 R*0.92 F*0.92 L+0.1 S-2 C*0.9", "Converts the beam into incendiary energy that ignites targets and applies damage over time, sacrificing immediate damage, effective range, firing speed, cooling responsiveness, and thermal capacity."],
          ["Freeze", "D*0.58 R*0.95 F*0.88 L+0.15 A+1 S+2 C*0.85", "Converts the beam into cryogenic energy that slows or freezes targets under sustained exposure, heavily reducing direct damage, firing speed, and thermal capacity in exchange for reliable crowd control."],
          ["Siphon", "D*0.75 R*0.85 F*0.88 L+0.2 S-4 C*0.8", "Redirects a small portion of energy dealt to valid enemies back into the wielder, restoring health while substantially reducing damage, range, firing speed, thermal capacity, and sustained control."],
        ],
      },
    },
  };
  const STATS = { D: 'Damage', R: 'Range', F: 'Rate of fire', L: 'Reload time', A: 'Accuracy', S: 'Stability', C: 'Clip size' };
  const BEAM_NAMES = { L: 'Cooling delay', C: 'Heat capacity' };
  const PAYLOAD = { Slug: '#ffd9a0', 'Raw Energy': '#ff5a36', Electric: '#3fd8e6', Fire: '#ff8a2b', Freeze: '#9fd0ff', Ricochet: '#ffe14d', Siphon: '#7be495' };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- stats ----------
  const apply = (s, mods) => {
    const out = { ...s };
    for (const [, k, op, v] of mods.matchAll(/([DRFLASC])([*=+-])([\d.]+)/g)) {
      const n = Number(v);
      out[k] = op === '*' ? out[k] * n : op === '=' ? n : out[k] + (op === '-' ? -n : n);
      if (k === 'C') out.C = Math.ceil(out.C - 1e-9);
    }
    return out;
  };
  const stats = (chassis, build) => Object.entries(CHASSIS[chassis].slots).reduce((s, [slot, list]) => apply(s, list[build[slot]][1]), CHASSIS[chassis].base);
  const names = (chassis, build) => Object.fromEntries(Object.entries(CHASSIS[chassis].slots).map(([slot, list]) => [slot, list[build[slot]][0]]));
  const defaults = (chassis) => Object.fromEntries(Object.keys(CHASSIS[chassis].slots).map((s) => [s, 0]));
  // the best each stat can reach on a chassis, so the bars have a full mark
  const best = (chassis) => Object.values(CHASSIS[chassis].slots).reduce((top, list) => {
    const all = list.map((p) => Object.fromEntries(Object.keys(STATS).map((k) => [k, apply(top, p[1])[k]])));
    return Object.fromEntries(Object.keys(STATS).map((k) => [k, Math.max(...all.map((a) => a[k]))]));
  }, CHASSIS[chassis].base);
  const TOP = Object.fromEntries(Object.keys(CHASSIS).map((c) => [c, best(c)]));
  const show = (k, v) => k === 'A' || k === 'S' ? `${Math.max(0, v).toFixed(0)}%` : k === 'L' ? `${v.toFixed(2)}s` : k === 'C' ? String(v) : v.toFixed(k === 'R' ? 0 : 2);

  let chassis = 'Rifle', build = defaults('Rifle'), slot = 'Barrel';
  const saved = { Rifle: build };
  let now = stats(chassis, build), parts = names(chassis, build);

  // ---------- markup ----------
  root.innerHTML = `
    <div class="wb">
      <div class="wb__bar">
        <div class="wb__chassis" role="group" aria-label="Chassis">${Object.keys(CHASSIS).map((c) => `<button type="button" data-chassis="${c}">${c}</button>`).join('')}</div>
        <p class="wb__about" data-about></p>
        <div class="wb__tools"><button class="cave__chip" type="button" data-random>Random build</button><button class="cave__chip" type="button" data-reset>Reset</button></div>
      </div>
      <div class="wb__range" data-screen>
        <canvas tabindex="0" aria-label="Test range. Your weapon works through a row of yellow target dummies. Take control to aim with the pointer or the up and down arrows, and fire with Space."></canvas>
        <div class="wb__hud"><p><span data-ammoname>Clip</span><b data-ammo>50</b></p><p><span>DPS</span><b data-dps>0</b></p></div>
        <div class="wb__mode"><button class="wb__boom" type="button" data-boom hidden>Detonate</button><button type="button" data-mute aria-pressed="true" hidden>Sound on</button><button class="wb__take" type="button" data-take></button></div>
      </div>
      <div class="wb__bench">
        <div class="wb__left">
          <div class="wb__slots" role="group" aria-label="Part slots" data-slots></div>
          <div class="wb__parts" role="group" aria-label="Parts" data-parts></div>
          <p class="wb__desc" data-desc aria-live="polite"></p>
        </div>
        <dl class="wb__stats" data-stats></dl>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const cv = $('canvas'), cx = cv.getContext('2d');

  function renderStats(preview) {
    const next = preview !== undefined ? stats(chassis, { ...build, [slot]: preview }) : now;
    $('[data-stats]').innerHTML = Object.keys(STATS).map((k) => {
      const d = next[k] - now[k], moved = Math.abs(d) > 0.004, good = k === 'L' ? d < 0 : d > 0;
      const pc = (v) => Math.max(0, Math.min(100, (v / TOP[chassis][k]) * 100));
      const label = (chassis === 'Beam' && BEAM_NAMES[k]) || STATS[k];
      const diff = moved ? `<i class="${good ? 'is-up' : 'is-down'}">${d > 0 ? '+' : '−'}${show(k, Math.abs(d))}</i>` : '';
      return `<div class="wb__stat"><dt>${label}</dt><dd>${diff}<b>${show(k, next[k])}</b></dd><span class="wb__meter" aria-hidden="true"><span style="width:${pc(Math.min(now[k], next[k]))}%"></span><span class="${good ? 'is-up' : 'is-down'}" style="width:${moved ? Math.abs(pc(next[k]) - pc(now[k])) : 0}%"></span></span></div>`;
    }).join('');
  }
  const describe = (i) => { const p = CHASSIS[chassis].slots[slot][i]; $('[data-desc]').innerHTML = `<b>${p[0]}</b> ${p[2]}`; };
  function renderParts() {
    $('[data-parts]').innerHTML = CHASSIS[chassis].slots[slot].map((p, i) => `<button type="button" data-part="${i}" aria-pressed="${i === build[slot]}">${p[0]}</button>`).join('');
    describe(build[slot]);
  }
  function renderSlots() {
    $('[data-slots]').innerHTML = Object.keys(CHASSIS[chassis].slots).map((s) => `<button type="button" data-slot="${s}" aria-pressed="${s === slot}"><span>${s}</span><b>${parts[s]}</b></button>`).join('');
  }
  function update(all) {
    now = stats(chassis, build); parts = names(chassis, build);
    if (all) {
      $$('[data-chassis]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chassis === chassis)));
      $('[data-about]').textContent = CHASSIS[chassis].about;
      $('[data-ammoname]').textContent = chassis === 'Beam' ? 'Heat' : 'Clip';
    }
    renderSlots(); renderParts(); renderStats(); rearm();
  }

  // ---------- test range ----------
  // Target health, blast, chain, burn, freeze, spooling, beam, bounce, and speed values are the game's, read from its
  // Blueprints. Headshots are new here, because its playtesters asked for them.
  // Distances run at PX to the metre and sizes at M to the metre, so targets stay big enough to see.
  const W = 960, H = 340, FLOOR = H - 44, PX = 9, M = 32, GUN = { x: 56, y: FLOOR - 64 };
  const at = (m) => GUN.x + m * PX, rand = (a, b) => a + Math.random() * (b - a);
  const LEDGE = { x: at(42), y: 198, w: 22 * PX, h: 14 }, CRATE = { x: at(71), y: FLOOR - 36, w: 42, h: 36 };
  const SOLID = [LEDGE, CRATE, { x: -80, y: FLOOR, w: W + 160, h: 90 }, { x: -80, y: -80, w: W + 160, h: 92 }, { x: W - 6, y: -60, w: 90, h: H + 120 }, { x: -80, y: -60, w: 80, h: H + 120 }];
  const CONE = Math.PI / 180 * (M / PX);   // one degree in the game, as it looks at this scale
  const PELLETS = /Scatter/, SPEED = { 'Turbo Rocket': 1.5, 'Super Slow': 1 / 1.5 };
  const COOLING = { Standard: 30, 'Expanded Sink': 30, 'Rapid Vent': 40, 'Responsive Sink': 20, 'Phase-Change': 70 };   // heat lost a second
  const EMIT = { Standard: '#ffcb00', Overcharged: '#ff4519', 'Long Range': '#00c4ff', Stabilised: '#b37cff', Efficient: '#3fff89' };
  const HP = 100, HEAD = 1.5;   // headshots do half as much again
  const SPOTS = [[14, 0, 0], [21, 0, 0], [34, 0, 2], [46, 1, 0], [55, 1, 0], [86, 0, 0]];   // metres away, on the upper floor, metres it moves each way
  let view = W, px = 1;   // phones see the first 60 metres, so it stays readable. px is one screen pixel in range units
  let targets = [], falls = [], clear = 0;
  let shots = [], fx = [], bits = [], nums = [], log = [], beams = [];
  let aim = -0.05, mark = { x: 400, y: 200 }, kick = 0, ammo = 50, cool = 0, reload = 0, queue = 0, spool = 0, held = false, pressed = false, letGo = false, manual = false;
  let heat = 0, rest = 0, hot = false, beamOn = 0, tick = 0, ticks = 0, gap = 0, auto = 0, quiet = 0, shake = 0, push = 0, stop = 0, turn = 0, clock = 0;
  let ping = { left: 0 };   // the hit marker on the crosshair

  function rearm() {
    ammo = now.C; cool = reload = queue = spool = heat = rest = beamOn = tick = ticks = gap = 0; hot = false; shots = []; beams = []; log = [];
    $('[data-boom]').hidden = parts.Detonator !== 'Manual';
    setup();
    if (!running) draw();
  }

  // stand everyone up, front to back
  function setup() {
    targets = SPOTS.map(([m, upper, sway], i) => ({ hp: HP, home: at(m), x: at(m), y: upper ? LEDGE.y : FLOOR, vy: 0, sway: sway * PX, t: m, down: 0, born: -i * 0.25, burn: 0, burnAt: 0, cold: 0, flash: 0, rot: 0, spin: 0 }));
    clear = quiet = 0;
  }

  const ground = (x, y) => (y <= LEDGE.y && inBox(LEDGE, x, LEDGE.y + 1, 4) ? LEDGE.y : inBox(CRATE, x, FLOOR - 1, 12) ? CRATE.y : FLOOR);
  const inBox = (b, x, y, r = 0) => x > b.x - r && x < b.x + b.w + r && y > b.y - r && y < b.y + b.h + r;
  const solidAt = (x, y) => SOLID.find((b) => inBox(b, x, y));
  const targetAt = (x, y, r, skip) => targets.find((t) => !t.down && t.born > 0.3 && !skip.has(t) && Math.abs(x - t.x) < 11 + r && y > t.y - 53 - r && y < t.y + r);
  const reach = (t, x, y) => Math.hypot(Math.max(0, Math.abs(x - t.x) - 9), y - Math.max(t.y - 48, Math.min(t.y - 4, y)));   // how far a point is from a target's body
  const colour = () => (parts.Emitter && parts.Payload === 'Raw Energy' ? EMIT[parts.Emitter] : PAYLOAD[parts.Payload]);

  // a lobbed rocket arcs onto the spot you're aiming at
  function lob(from) {
    const dx = Math.max(30, mark.x - from.x), dy = mark.y - from.y, T = Math.max(0.55, dx / (30 * PX) * 1.1), g = (8 * Math.min(150, Math.max(34, dx * 0.28))) / (T * T);
    return { vx: dx / T, vy: (dy - 0.5 * g * T * T) / T, g };
  }
  const pose = () => { if (parts.Propulsion !== 'Lobbed') return aim - kick; const v = lob(GUN); return Math.atan2(v.vy, v.vx) - kick; };
  const muzzle = () => { const a = pose(), l = gunLength(); return { a, x: GUN.x + Math.cos(a) * l, y: GUN.y + Math.sin(a) * l }; };
  const spread = () => (1 - Math.max(0, Math.min(100, now.A)) / 100) * 2 * CONE * rand(-1, 1);   // a cone of up to 2 degrees

  const bit = (o) => { if (bits.length < 260) bits.push({ vx: 0, vy: 0, g: 0, age: 0, life: 0.5, size: 2, col: '#fff', ...o }); };
  const sparks = (x, y, n, col, v = 140) => { for (let i = 0; i < n; i++) { const a = rand(0, 7), s = rand(0.3, 1) * v; bit({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, g: 420, life: rand(0.15, 0.4), size: rand(1, 2.2), col, glow: true }); } };

  // ---------- sound ----------
  // made on the spot with Web Audio, so there's nothing to download. Silent until someone takes control
  const VOLUME = 0.5, heard = {};
  let audio = null, out, level, noise, hum, humTone, muted = false;
  function rig(ctx) {
    audio = ctx; out = ctx.createDynamicsCompressor(); level = ctx.createGain(); level.gain.value = muted ? 0 : VOLUME; out.connect(level).connect(ctx.destination);   // the compressor stops fast weapons piling up
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand(-1, 1);
    hum = ctx.createGain(); hum.gain.value = 0; humTone = ctx.createBiquadFilter(); humTone.frequency.value = 500; humTone.connect(hum).connect(out);
    for (const f of [92, 93.1, 185]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(humTone); o.start(); }
  }
  function wake() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!audio && Ctx) rig(new Ctx());
    audio?.resume();
  }
  // both slide from one pitch to another while they fade out
  const play = (node, pitch, from, to, dur, vol, wait) => {
    const at = audio.currentTime + wait, g = audio.createGain();
    pitch.setValueAtTime(from, at); pitch.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); node.connect(g).connect(out);
    return at;
  };
  const tone = (type, from, to, dur, vol, wait = 0) => { const o = audio.createOscillator(); o.type = type; const at = play(o, o.frequency, from, to, dur, vol, wait); o.start(at); o.stop(at + dur); };
  const hiss = (type, from, to, dur, vol, wait = 0) => { const s = audio.createBufferSource(), f = audio.createBiquadFilter(); s.buffer = noise; f.type = type; s.connect(f); const at = play(f, f.frequency, from, to, dur, vol, wait); s.start(at, Math.random(), dur); };
  const SOUNDS = {
    shot(w, big) { hiss('lowpass', 5200 * w, 350, 0.1 + big * 0.35, 0.45 + big * 0.6); tone('triangle', 190 * w, 42, 0.08 + big * 0.16, 0.6 + big * 0.5); hiss('lowpass', 1100, 220, 0.3 + big * 0.5, 0.14 + big * 0.12); },
    launch(w) { hiss('lowpass', 1500 * w, 160, 0.4, 0.8); tone('sine', 130 * w, 38, 0.28, 1); },
    boom(w) { hiss('lowpass', 2200 * w, 55, 1.5, 1.2); tone('sine', 95 * w, 26, 0.7, 1.1); },
    hit(w) { tone('triangle', 560 * w, 260, 0.06, 0.5); },
    head(w) { tone('sine', 1750 * w, 1600, 0.16, 0.32); tone('sine', 2620 * w, 2400, 0.1, 0.14); },
    kill(w) { tone('triangle', 330 * w, 62, 0.18, 0.8); hiss('bandpass', 1300 * w, 380, 0.12, 0.7); },
    reload() { hiss('bandpass', 2300, 1500, 0.05, 0.9); tone('square', 210, 120, 0.035, 0.12); },
    ready() { hiss('bandpass', 1500, 2100, 0.04, 0.5); hiss('bandpass', 2700, 2000, 0.05, 0.55, 0.07); tone('square', 260, 150, 0.03, 0.12, 0.07); },
    hot() { hiss('highpass', 1800, 5200, 0.9, 0.35); tone('sawtooth', 420, 70, 0.35, 0.25); },
  };
  function sound(name) {
    if (!audio || !manual || audio.currentTime - heard[name] < (chassis === 'Beam' && name !== 'kill' ? 0.11 : 0.04)) return;
    heard[name] = audio.currentTime; SOUNDS[name](rand(0.94, 1.06), Math.min(1, now.D / 20));
  }

  // ---------- damage ----------
  // dx, dy is the way the hit was travelling, and force is how hard it throws them if it finishes them off
  function hurt(t, dmg, { head = false, burn = false, dx = 1, dy = 0, force = 150 } = {}) {
    if (t.down || dmg <= 0) return;
    if (head) dmg *= HEAD;
    quiet = 0;
    t.hp -= dmg; if (t.flash < -0.16) t.flash = 0.06; if (!burn) t.spin += Math.sign(dx) * Math.min(8, 0.6 + dmg * 0.17); log.push([clock, dmg]);
    const last = nums.find((n) => n.t === t && n.head === head && n.age < (chassis === 'Beam' ? 0.22 : 0.06)), dead = t.hp <= 0;
    if (last) last.v += dmg; else nums.push({ t, x: t.x, y: t.y - 66, to: rand(-34, 34), v: dmg, age: 0, head });
    if (!burn && (dead || (chassis !== 'Beam' && !(ping.kill && ping.left > 0)))) ping = { left: dead ? 0.28 : 0.12, head, kill: dead, x: mark.x, y: mark.y };
    if (dead) sound('kill'); if (head) sound('head'); else if (!dead && !burn) sound('hit');
    if (!dead) return;
    t.down = 0.001; t.burn = t.cold = 0;
    // knocked off their stand, and a headshot takes the head with it
    const throwIt = (part, up, k, spin) => falls.push({ part, x: t.x, y: t.y - up, vx: dx * force * k + rand(-15, 15), vy: Math.min(0, dy) * force * 0.6 - rand(130, 200) * k, rot: t.rot, spin: (Math.sign(dx) || 1) * spin, age: 0 });
    throwIt(head ? 'body' : '', 24, 1, rand(3, 5)); if (head) throwIt('head', 42, 1.45, rand(9, 15));
    for (let i = 0; i < 12; i++) bit({ x: t.x + rand(-9, 9), y: t.y - (head ? rand(36, 50) : rand(8, 48)), vx: dx * rand(20, force), vy: rand(-190, -30), g: 620, life: rand(0.45, 0.85), size: rand(2, 4), col: i % 3 ? '#ffc21a' : '#c98200', land: t.y });
    stop = targets.some((o) => !o.down) ? 0.05 : 0.3;   // time catches for a moment, and for longer on the last one
  }
  function hit(t, dmg, o) {
    hurt(t, dmg, o);
    const p = parts.Payload;
    if (p === 'Fire' && !t.down) { t.burn = 12; t.burnAt = t.burnAt > 0 ? t.burnAt : 0.5; }   // 12 ticks, half a second apart
    if (p === 'Freeze' && !t.down) t.cold = 2.5;
    if (p === 'Siphon') bit({ x: t.x, y: t.y - 28, home: true, life: 0.45, size: 3, col: PAYLOAD.Siphon, glow: true });
    if (p === 'Electric') {   // jumps to the 2 closest targets within 4 metres, losing half its damage each time
      const done = new Set([t]);
      for (let from = t, d = dmg / 2, n = 0; n < 2; n++, d /= 2) {
        const next = targets.filter((o) => !o.down && !done.has(o) && Math.hypot(o.x - from.x, o.y - from.y) < 4 * M).sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x))[0];
        if (!next) break;
        done.add(next); fx.push({ kind: 'arc', a: from, b: next, age: 0, life: 0.12 }); hurt(next, d, { dx: Math.sign(next.x - from.x) }); from = next;
      }
    }
  }
  function explode(s) {
    s.dead = true; shake = 8; sound('boom');
    fx.push({ kind: 'boom', x: s.x, y: s.y, age: 0, life: 0.38 });
    sparks(s.x, s.y, 14, '#ffd9a0', 260);
    for (let i = 0; i < 9; i++) bit({ x: s.x + rand(-14, 14), y: s.y + rand(-14, 14), vx: rand(-35, 35), vy: rand(-60, -10), life: rand(0.6, 1.2), size: rand(9, 18), smoke: true });
    for (const t of targets) {   // full damage inside half a metre, down to 20% at 2 metres
      const d = reach(t, s.x, s.y) / M;
      const a = Math.atan2(t.y - 30 - s.y, t.x - s.x);
      if (d < 2) hit(t, now.D * (1 - 0.8 * Math.max(0, Math.min(1, (d - 0.5) / 1.5))), { dx: Math.cos(a), dy: Math.sin(a), force: 300 });
    }
  }

  // follow a straight shot: bullets and beams both hit the moment you fire
  function trace(x, y, a, { bounce = 0, pierce = 1, wide = 0, keep = 1 } = {}) {
    const pts = [[x, y]], hits = [], seenBy = new Set();
    let dx = Math.cos(a), dy = Math.sin(a), mult = 1, wall = false;
    for (let left = now.R * PX; left > 0; left -= 3) {
      const nx = x + dx * 3, ny = y + dy * 3, t = targetAt(nx, ny, wide, seenBy), b = solidAt(nx, ny);
      if (t) { seenBy.add(t); hits.push([t, mult, { head: ny < t.y - 37, dx, dy }]); if (hits.length >= pierce) { x = nx + dx * 6; y = ny + dy * 6; break; } }
      if (b) {
        if (bounce-- <= 0) { wall = true; break; }
        pts.push([x, y]); mult *= keep;
        if (inBox(b, x, ny)) dy = -dy; else dx = -dx;
        continue;
      }
      x = nx; y = ny;
    }
    pts.push([x, y]);
    return { pts, hits, wall, x, y };
  }

  function fire() {
    const m = muzzle(), launcher = chassis === 'Launcher';
    if (launcher) {
      const a = m.a + spread(), p = parts.Propulsion, v = 30 * PX * (SPEED[p] || 1), arc = p === 'Lobbed' ? lob(m) : null;
      shots.push({ x: m.x, y: m.y, vx: arc ? arc.vx * (1 + spread()) : Math.cos(a) * v, vy: arc ? arc.vy : Math.sin(a) * v, g: arc ? arc.g : 0, prop: p, go: 0, age: 0, hops: 0, phase: 0, rest: 0, puff: 0 });
      for (let i = 0; i < 7; i++) bit({ x: GUN.x - Math.cos(m.a) * 44, y: GUN.y - Math.sin(m.a) * 44, vx: -Math.cos(m.a) * rand(40, 150), vy: rand(-30, 20), life: rand(0.35, 0.8), size: rand(5, 11), smoke: true });
    } else {
      const n = PELLETS.test(parts.Barrel) ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const r = trace(m.x, m.y, m.a + spread(), { bounce: parts.Payload === 'Ricochet' ? 1 : 0 });
        r.hits.forEach(([t, , o]) => hit(t, now.D / n, { ...o, force: Math.min(300, 130 + now.D * 6) }));
        fx.push({ kind: 'tracer', pts: r.pts, age: 0, life: 0.07 });
        if (r.wall) { sparks(r.x, r.y, 4, '#ffd9a0', 90); bit({ x: r.x, y: r.y, vy: -14, life: 0.5, size: 6, smoke: true }); } else if (r.hits.length) sparks(r.x - 8, r.y, 2, colour(), 80);
      }
      bit({ x: GUN.x + 8, y: GUN.y - 8, vx: rand(-70, -25), vy: rand(-190, -130), g: 620, life: 0.9, size: 2.4, col: '#e0b04a', land: FLOOR, casing: true });
    }
    fx.push({ kind: 'flash', x: m.x, y: m.y, a: m.a, age: 0, life: 0.05, big: launcher || PELLETS.test(parts.Barrel) });
    kick = Math.min(0.32, kick + (1 - Math.max(0, now.S) / 100) * 1.5 * CONE * 0.5);
    sound(launcher ? 'launch' : 'shot');
    push = launcher ? 2.2 : Math.min(1.8, 0.7 + now.D * 0.05); shake = Math.max(shake, launcher ? 3 : Math.min(2, now.D * 0.08));   // bigger guns kick harder
    ammo--; spool = Math.min(1, spool + 0.08);
  }

  function trigger(dt) {
    cool -= dt;
    if (!held) spool = 0;
    if (reload > 0) {
      const shells = parts.Magazine === 'Shell Loading';
      reload -= dt;
      if (reload <= 0) { sound('ready'); if (shells && ammo + 1 < now.C) { ammo++; reload = now.L; } else ammo = now.C; }
      if (!(shells && pressed && ammo > (manual ? 0 : 7))) return;
      reload = 0;
    }
    if (ammo <= 0) { reload = now.L; queue = 0; sound('reload'); return; }
    const mode = parts.Trigger, n = mode[0] === '2' ? 2 : mode[0] === '3' ? 3 : 0;
    if (cool > 0) return;
    if (queue > 0) { fire(); queue--; cool = queue ? 0.07 : n / now.F; return; }
    if (!(mode === 'Full Auto' || mode === 'Spooling' ? held : pressed)) return;
    pressed = false;
    if (n) queue = Math.min(n, ammo) - 1;
    fire();
    cool = n && queue ? 0.07 : 1 / (now.F * (mode === 'Spooling' ? 0.55 + 0.75 * spool : 1));   // spools from 55% to 130%
  }

  function beam(dt) {
    beams = []; gap -= dt;
    if (held && !hot) {
      beamOn += dt; rest = 0;
      if (gap > 0) return;
      const lens = parts.Lens, m = muzzle(), fan = lens === 'Prism' ? [-2.5, 0, 2.5] : [0];
      const rays = fan.map((f) => trace(m.x, m.y, m.a + f * CONE, { bounce: lens === 'Reflector' ? 8 : 0, keep: 0.75, pierce: lens === 'Piercing' ? 3 : 1, wide: lens === 'Wide' ? 0.15 * M : 0 }));
      beams = rays;
      const grow = parts.Regulator === 'Escalating' ? 1 + 0.15 * Math.min(3, Math.floor(beamOn)) : 1;   // a step up every second
      for (tick += dt * now.F; tick >= 1 && heat < now.C; tick--) {
        for (const r of rays) { r.hits.forEach(([t, k, o]) => hit(t, now.D * k * grow * (lens === 'Prism' ? 0.33 : 1), o)); if (Math.random() < 0.5) sparks(r.x, r.y, 1, colour(), 110); }
        heat++; push = 0.35; kick = Math.min(0.05, kick + (1 - Math.max(0, now.S) / 100) * 0.006);
        if (parts.Regulator === 'Burst' && ++ticks % 10 === 0) { gap = 0.15; break; }
      }
      if (heat >= now.C) { hot = true; rest = 0; sound('hot'); }
    } else {
      beamOn = 0; rest += dt;
      if (rest > now.L) heat = Math.max(0, heat - COOLING[parts.Cooling] * dt);
      if (hot) { if (Math.random() < 0.3) bit({ x: GUN.x + rand(0, 40), y: GUN.y - 10, vy: -40, life: 0.7, size: rand(4, 8), smoke: true }); if (heat <= now.C * 0.5) hot = false; }
    }
  }

  function moveShots(dt) {
    const shell = parts.Shell, det = parts.Detonator, limit = { Bouncing: 1, Rebounding: 4 }[shell] || 0, soft = shell === 'Rebounding' ? [0.9, 0.95] : [0.6, 0.8];   // bounce, grip
    for (const s of shots) {
      s.age += dt;
      const ready = shell !== 'Rebounding' || s.hops >= 4;
      if (ready && det === 'Proximity' && s.age > 0.1 && targets.some((t) => !t.down && reach(t, s.x, s.y) < 1.5 * M)) { explode(s); continue; }
      if ((det === 'Timed' && s.age > 3) || s.age > 10) { explode(s); continue; }
      if (s.stuck) { s.rest += dt; if (s.on) { if (s.on.down) s.on = null; else s.x = s.on.x + s.ox; } if (det === 'Contact' && s.rest > 0.7) explode(s); continue; }
      if ((s.puff -= dt) < 0) { s.puff = 0.03; bit({ x: s.x, y: s.y, vy: -8, life: rand(0.35, 0.7), size: rand(3, 6), smoke: true }); bit({ x: s.x, y: s.y, life: 0.14, size: 4, col: '#ffb057', glow: true }); }
      const steps = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vy) * dt) / 6)), d = dt / steps;
      for (let i = 0; i < steps && !s.dead && !s.stuck; i++) {
        s.vy += (s.fall ? 500 : s.prop === 'Scuttle' ? 900 : s.g) * d;
        if (s.prop === 'Scuttle' && !s.fall && s.vx > 0 && inBox(CRATE, s.x + 5, s.y) && s.y > CRATE.y) { s.y -= 260 * d; s.vy = 0; continue; }
        let nx = s.x + s.vx * d, ny = s.y + s.vy * d;
        if (s.prop === 'Corkscrew' && !s.fall) { s.phase += d * 12.57; const w = Math.cos(s.phase) * 12.57 * 0.4 * M * d, a = Math.atan2(s.vy, s.vx); nx -= Math.sin(a) * w; ny += Math.cos(a) * w; }
        s.go += Math.hypot(nx - s.x, ny - s.y);
        const t = targetAt(nx, ny, 0.15 * M, NONE), b = solidAt(nx, ny);
        if (t && ready && shell !== 'Sticky' && det === 'Contact') { s.x = nx; s.y = ny; explode(s); continue; }
        if (t && shell === 'Sticky') { s.stuck = true; s.on = t; s.ox = nx - t.x; continue; }
        if (!t) s.last = null;
        else if (t !== s.last) {   // a shell that isn't ready to go off bounces back, or drops at their feet
          s.last = t; s.fall = true; t.spin += 3;
          if (s.hops++ < limit) { s.vx = -Math.sign(s.vx) * 14; s.vy = -110; } else s.vx = s.vy = 0;
          continue;
        }
        if (b) {
          const flat = inBox(b, s.x, ny);
          if (s.prop === 'Scuttle' && !s.fall && flat && s.vy > 0) { s.vy = 0; s.x += s.vx * d; if (solidAt(s.x, s.y)) s.x -= s.vx * d; continue; }
          if (s.hops < limit) { s.hops++; if (flat) { s.vy *= -soft[0]; s.vx *= soft[1]; } else { s.vx *= -soft[0]; s.vy *= soft[1]; } continue; }
          if (shell === 'Sticky') { s.stuck = true; continue; }
          if (det === 'Contact') { explode(s); continue; }
          if (flat && s.vy >= 0) s.stuck = true; else { s.vx = s.vy = 0; s.fall = true; if (flat) s.y += 2; }
          continue;
        }
        s.x = nx; s.y = ny;
        if (s.go > now.R * PX && !s.g) s.fall = true;
      }
    }
    shots = shots.filter((s) => !s.dead);
  }
  const NONE = new Set();
  const detonate = () => { shots.forEach(explode); shots = []; };

  // on its own, the weapon works its way from the nearest target to the furthest. Rifles go for the head when their
  // spread at that distance is no wider than the head, so accuracy decides how far away they can do it
  const blocked = (x, y) => { for (let k = 0.2; k < 0.97; k += 0.015) { const X = GUN.x + (x - GUN.x) * k, Y = GUN.y + (y - GUN.y) * k; if (inBox(LEDGE, X, Y, 2) || inBox(CRATE, X, Y, 2)) return true; } return false; };
  function aimAt(t) {
    const sure = chassis === 'Rifle' && (1 - Math.min(100, now.A) / 100) * 2 * CONE * (t.x - GUN.x) < 8;
    return [sure ? 46 : 24, 34, 46].map((up) => t.y - up).find((y, i) => i === 2 || parts.Propulsion === 'Lobbed' || !blocked(t.x, y));
  }
  const canReach = (t) => !t.down && t.born > 0.3 && t.home + t.sway < Math.min(view - 44, GUN.x + now.R * PX);
  function autopilot(dt) {
    const t = targets.filter(canReach).sort((a, b) => a.x - b.x)[0];
    held = false;
    if (t) {
      const y = aimAt(t), k = Math.min(1, dt * 8);
      mark.x += (t.x - mark.x) * k; mark.y += (y - mark.y) * k;
      const a = Math.atan2(y - GUN.y, t.x - GUN.x) + kick * 0.85;
      aim += (a - aim) * k;
      held = Math.abs(a - aim) < 0.07 && Math.abs(mark.x - t.x) < 40;
      auto -= dt;
      if (held && auto <= 0) { pressed = true; auto = 0.15; }
    }
    if (parts.Detonator === 'Manual' && shots.some((s) => (s.age > 0.3 && targets.some((o) => !o.down && reach(o, s.x, s.y) < M)) || s.age > 3.2)) detonate();
  }

  function step(dt) {
    clock += dt;
    if (!manual) autopilot(dt);
    if (keyAim) { aim = Math.max(-1.1, Math.min(0.5, aim + keyAim * dt * 0.9)); mark = { x: GUN.x + Math.cos(aim) * 420, y: GUN.y + Math.sin(aim) * 420 }; }
    if (chassis === 'Beam') beam(dt); else trigger(dt);
    if (audio) { hum.gain.setTargetAtTime(manual && beams.length ? 0.05 : 0, audio.currentTime, 0.025); humTone.frequency.setTargetAtTime(450 + 1500 * (heat / now.C), audio.currentTime, 0.05); }   // the beam's hum brightens as it heats up
    if (held) quiet += dt;
    if (letGo) held = letGo = false;   // let go after the shot, so the quickest tap still fires
    if (!held) pressed = false;
    if (held) turn += dt * 30;
    kick *= Math.exp(-dt * 9); shake *= Math.exp(-dt * 12); push *= Math.exp(-dt * 15); ping.left -= dt;
    moveShots(dt);
    for (const t of targets) {
      const floor = ground(t.x, t.y);
      if (t.y < floor) { t.vy += 900 * dt; t.y = Math.min(floor, t.y + t.vy * dt); } else { t.vy = 0; t.y = Math.max(floor, t.y - 240 * dt); }   // drop off the ledge, or hop the crate
      t.flash -= dt;
      if (t.down) { t.down += dt; continue; }
      const slow = t.cold > 0 ? 0.5 : 1;   // frozen targets run at half speed
      t.born = Math.min(1, t.born + dt * 4); t.cold -= dt;
      if (t.burn > 0 && (t.burnAt -= dt) <= 0) { t.burnAt = 0.5; t.burn--; hurt(t, now.D * 0.05, { burn: true }); if (t.down) continue; }
      if (t.burn > 0 && Math.random() < 0.5) bit({ x: t.x + rand(-9, 9), y: t.y - rand(4, 46), vy: rand(-70, -35), life: rand(0.25, 0.5), size: rand(2, 4.5), col: Math.random() < 0.5 ? '#ff7a1a' : '#ffc53d', glow: true });
      t.spin += (-t.rot * 110 - t.spin * 5) * dt * slow; t.rot = Math.max(-0.5, Math.min(0.5, t.rot + t.spin * dt * slow));
      t.t += dt * slow; t.x = t.home + Math.sin(t.t * 0.9) * t.sway;
    }
    // nobody gets back up until everyone is down. Targets you can't reach slide closer once the rest are gone,
    // and so does everyone left if nothing has landed for a while
    const left = targets.filter((t) => !t.down);
    if (!left.length) { if ((clear += dt) > 1.1) setup(); } else if (left.every((t) => t.born >= 1) && (quiet > 6 || !left.some(canReach))) left.forEach((t) => { t.home = Math.max(Math.min(t.home, at(14)), t.home - 5 * PX * dt); });
    for (const f of falls) {
      f.age += dt; f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.spin * dt;
      if (f.x > W - 16) { f.x = W - 16; f.vx *= -0.5; }
      const r = f.part === 'head' ? 7 : 11 + 13 * Math.abs(Math.cos(f.rot)), floor = ground(f.x, f.y), on = floor === CRATE.y && f.y > CRATE.y ? FLOOR : floor;
      if (f.y + r < on) continue;
      f.y = on - r; f.vy *= -0.38; f.vx *= 0.75; f.spin *= 0.7;
      if (f.part !== 'head') f.rot += ((Math.round(f.rot / Math.PI - 0.5) + 0.5) * Math.PI - f.rot) * 0.25;   // settle lying down
    }
    falls = falls.filter((f) => f.age < 1.3);
    fx = fx.filter((f) => (f.age += dt) < f.life);
    nums = nums.filter((n) => (n.age += dt) < 0.7);
    for (const b of bits) {
      b.age += dt; b.vy += b.g * dt;
      if (b.home) { const k = b.age / b.life; b.x += (GUN.x - b.x) * k * 0.3; b.y += (GUN.y - b.y) * k * 0.3; } else { b.x += b.vx * dt; b.y += b.vy * dt; }
      if (b.land && b.y > b.land - 2) { b.y = b.land - 2; b.vy *= -0.35; b.vx *= 0.6; }
    }
    bits = bits.filter((b) => b.age < b.life);
    log = log.filter((l) => clock - l[0] < 3);
  }

  // ---------- drawing ----------
  const bg = document.createElement('canvas');
  const BARREL = { Assault: 50, 'Light Assault': 36, Gatling: 50, LMG: 60, 'Tight Scatter': 46, Scatter: 42, 'Wide Scatter': 36, Marksman: 64, Sniper: 80 };
  const EMITTER = { Standard: 38, Overcharged: 40, 'Long Range': 58, Stabilised: 44, Efficient: 34 };
  const gunLength = () => 24 + (chassis === 'Rifle' ? BARREL[parts.Barrel] : chassis === 'Beam' ? EMITTER[parts.Emitter] : 50);
  const ramp = (c, x0, y0, x1, y1, ...stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const halo = (c, x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1; };

  // the room never changes, so it's painted once: grey grid walls and strip lights, like the game's own test range
  function paintRoom(k) {
    bg.width = cv.width; bg.height = cv.height;
    const c = bg.getContext('2d'), line = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
    c.setTransform(k, 0, 0, k, 0, 0);
    const grid = (x, y, w, h, n) => {
      for (let i = 0; i * 18 <= w; i++) { c.lineWidth = i % n ? 0.6 : 1.5; c.strokeStyle = `rgba(8,10,14,${i % n ? 0.28 : 0.5})`; line(x + i * 18, y, x + i * 18, y + h); }
      for (let i = 0; i * 18 <= h; i++) { c.lineWidth = i % n ? 0.6 : 1.5; c.strokeStyle = `rgba(8,10,14,${i % n ? 0.28 : 0.5})`; line(x, y + h - i * 18, x + w, y + h - i * 18); }
    };
    c.fillStyle = ramp(c, 0, 0, 0, FLOOR, '#1d2128', '#343a44', '#464d59'); c.fillRect(0, 0, W, FLOOR);
    grid(0, 0, W, FLOOR, 5);
    // the two-storey block the ledge belongs to
    c.fillStyle = ramp(c, 0, LEDGE.y, 0, FLOOR, '#0d1015', '#1c2129'); c.fillRect(LEDGE.x, LEDGE.y, LEDGE.w, FLOOR - LEDGE.y);
    for (const x of [LEDGE.x, LEDGE.x + LEDGE.w / 2 - 8, LEDGE.x + LEDGE.w - 16]) { c.fillStyle = ramp(c, x, 0, x + 16, 0, '#5b6371', '#3b424d'); c.fillRect(x, LEDGE.y, 16, FLOOR - LEDGE.y); }
    c.globalCompositeOperation = 'lighter';
    for (const x of [150, 390, 630, 870]) halo(c, x, 14, 250, '#fff1d6', 0.26);
    halo(c, LEDGE.x + LEDGE.w / 4 + 4, LEDGE.y + 16, 70, '#fff1d6', 0.16); halo(c, LEDGE.x + LEDGE.w * 0.75 - 4, LEDGE.y + 16, 70, '#fff1d6', 0.16);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#0f1217'; c.fillRect(0, 0, W, 12);
    for (const x of [150, 390, 630, 870]) { c.fillStyle = '#2b3039'; c.fillRect(x - 40, 9, 80, 6); c.fillStyle = '#fff6e2'; c.fillRect(x - 36, 13, 72, 3); }
    // floor, with lines running towards you
    c.fillStyle = ramp(c, 0, FLOOR, 0, H, '#666e7b', '#3a404a', '#20242b'); c.fillRect(0, FLOOR, W, H - FLOOR);
    c.strokeStyle = 'rgba(210,218,230,0.16)'; c.lineWidth = 0.8;
    for (const y of [4, 11, 22, 36]) line(0, FLOOR + y, W, FLOOR + y);
    for (let i = -24; i <= 24; i++) line(W / 2 + i * 30, FLOOR, W / 2 + i * 56, H);
    c.fillStyle = 'rgba(8,10,14,0.5)'; c.fillRect(0, FLOOR, W, 1.5);
    c.font = `600 ${Math.max(12, 10 * px)}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.fillStyle = '#e8ecf3';
    for (let m = 20; m <= 80; m += 20) { c.fillRect(at(m) - 0.75, FLOOR + 3, 1.5, 7); c.fillText(`${m}m`, at(m), FLOOR + 12 + Math.max(12, 10 * px)); }
    for (const b of [LEDGE, CRATE]) {
      c.fillStyle = ramp(c, 0, b.y, 0, b.y + b.h, '#7c8593', '#4a515d'); c.fillRect(b.x, b.y, b.w, b.h);
      c.fillStyle = '#a9b1bf'; c.fillRect(b.x, b.y, b.w, 2.5); c.fillStyle = 'rgba(8,10,14,0.35)'; c.fillRect(b.x, b.y + b.h - 2, b.w, 2);
    }
    c.strokeStyle = 'rgba(8,10,14,0.4)'; c.lineWidth = 1; c.strokeRect(CRATE.x + 5, CRATE.y + 7, CRATE.w - 10, CRATE.h - 13); line(CRATE.x + 5, CRATE.y + 7, CRATE.x + CRATE.w - 5, CRATE.y + CRATE.h - 6);
  }

  const shape = (fill, ...p) => { cx.fillStyle = fill; cx.beginPath(); for (let i = 0; i < p.length; i += 2) cx.lineTo(p[i], p[i + 1]); cx.closePath(); cx.fill(); cx.stroke(); };
  const slab = (fill, x, y, w, h, r = 1.5) => { cx.fillStyle = fill; cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fill(); cx.stroke(); };
  const oval = (fill, x, y, rx, ry, stroke) => { cx.fillStyle = fill; cx.beginPath(); cx.ellipse(x, y, rx, ry, 0, 0, 7); cx.fill(); if (stroke) cx.stroke(); };

  // one dummy, standing on 0, 0. Part is 'head' or 'body' for half of one
  function dummy(tint, part) {
    const skin = ramp(cx, -11, 0, 11, 0, '#ffe68a', '#ffc524', '#f0a300', '#9c6400'), body = (fill) => { cx.fillStyle = fill; cx.beginPath(); cx.roundRect(-11, -34, 22, 34, 11); cx.fill(); };
    if (part !== 'head') { body(skin); body(ramp(cx, 0, -34, 0, 0, 'rgba(255,255,255,0.12)', 'rgba(60,30,0,0.35)')); oval('rgba(255,255,255,0.5)', -5, -22, 1.7, 7); if (tint) body(tint); }
    if (part !== 'body') { oval(skin, 0, -42, 8.5, 6.8); oval('rgba(255,255,255,0.55)', -3, -44, 2.6, 1.6); if (tint) oval(tint, 0, -42, 8.5, 6.8); }
  }
  function drawTarget(t) {
    oval('rgba(6,8,11,0.45)', t.x + 5, t.y + 0.5, 19, 3.5);
    oval(ramp(cx, t.x - 15, 0, t.x + 15, 0, '#ffd34d', '#f0a400', '#8f5d00'), t.x, t.y - 2, 15, 3.6);
    if (t.down || t.born <= 0) return;
    const b = t.born - 1;
    cx.save(); cx.translate(t.x, t.y - 4); cx.rotate(t.rot); cx.scale(1, 1 + 2.7 * b ** 3 + 1.7 * b ** 2);   // springs up a little too far, then settles
    dummy(t.flash > 0 ? 'rgba(255,255,255,0.75)' : t.cold > 0 ? 'rgba(120,196,255,0.62)' : ''); cx.restore();
    if (t.hp >= HP) return;
    const top = t.y - 64;
    cx.fillStyle = 'rgba(8,10,14,0.85)'; cx.fillRect(t.x - 18, top, 36, 6); cx.fillStyle = '#5d636d'; cx.fillRect(t.x - 17, top + 1, 34, 4); cx.fillStyle = '#1c9be8'; cx.fillRect(t.x - 17, top + 1, 34 * Math.max(0, t.hp / HP), 4);
  }
  // the gap shows how accurate the weapon is at that distance, and opens up as it kicks
  function drawCrosshair() {
    const s = Math.max(1, px * 0.8), off = chassis === 'Beam' ? 0 : (1 - Math.max(0, Math.min(100, now.A)) / 100) * 2 * CONE * Math.hypot(mark.x - GUN.x, mark.y - GUN.y), gap = Math.min(34, 4 * s + off + kick * 50);
    const lines = (w, c) => { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cx.moveTo(x * gap, y * gap); cx.lineTo(x * (gap + 7 * s), y * (gap + 7 * s)); } cx.stroke(); };
    cx.save(); cx.translate(mark.x, mark.y); cx.lineCap = 'round'; cx.globalAlpha = manual ? 1 : 0.6;
    lines(3.5 * s, 'rgba(8,10,14,0.7)'); lines(1.6 * s, '#ffffff');
    if (ping.left > 0) {
      const a = 5 * s, b = (ping.kill ? 15 : 10) * s;
      cx.globalAlpha = Math.min(1, ping.left * 10); cx.translate(ping.x - mark.x, ping.y - mark.y); cx.rotate(Math.PI / 4);
      for (const [w, c] of [[5 * s, 'rgba(8,10,14,0.7)'], [2.6 * s, ping.kill ? '#ff5a36' : ping.head ? '#ffd34d' : '#ffffff']]) { cx.strokeStyle = c; cx.lineWidth = w; cx.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cx.moveTo(x * a, y * a); cx.lineTo(x * b, y * b); } cx.stroke(); }
    }
    cx.restore();
  }

  function drawGun() {
    const steel = ramp(cx, 0, -12, 0, 10, '#d3dae6', '#8b95a6', '#4b5463'), dark = ramp(cx, 0, -10, 0, 22, '#4a5363', '#252b35', '#161a21'), glow = colour(), l = gunLength(), a = pose() + (reload > 0 && parts.Magazine !== 'Shell Loading' ? Math.sin(Math.PI * Math.min(1, reload / now.L)) * 0.24 : 0);   // dips while it reloads
    // tripod
    cx.lineCap = 'round';
    for (const [x, c] of [[-20, '#1b2028'], [22, '#2b323d'], [3, '#3a424f']]) { cx.strokeStyle = c; cx.lineWidth = 4.5; cx.beginPath(); cx.moveTo(GUN.x, GUN.y + 14); cx.lineTo(GUN.x + x, FLOOR + 3); cx.stroke(); }
    cx.lineCap = 'butt'; cx.strokeStyle = '#0c0f14'; cx.lineWidth = 1;
    slab('#3a424f', GUN.x - 5, GUN.y + 4, 10, 14, 3);
    cx.save(); cx.translate(GUN.x, GUN.y); cx.rotate(a); cx.translate(-push * 6, 0);

    const s = parts.Stock;
    if (/Skeleton|Aluminium|Lightweight/.test(s)) { cx.save(); cx.strokeStyle = s === 'Skeleton' ? '#39414e' : '#9aa4b5'; cx.lineWidth = 3.2; cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(-20, -5); cx.lineTo(-44, -4); cx.lineTo(-44, 12); cx.lineTo(-20, 3); cx.stroke(); cx.restore(); } else if (s === 'Exhaust Port') { shape(steel, -18, -8, -40, -8, -50, -13, -50, 13, -40, 8, -18, 8); for (let i = 0; i < 3; i++) slab('#11151b', -36 + i * 6, -4, 3, 8, 1); } else {
      const big = /Weighted|Dampening|Anchor|Thermal/.test(s) ? 4 : 0;
      shape(dark, -18, -7, -42, -6 - big / 2, -46, -6 - big, -46, 13 + big, -40, 13 + big, -18, 6);
      slab(big ? '#ff5a36' : '#5b6575', -49, -6 - big, 4, 19 + big * 2, 1.5);
      if (s === 'Precision') { slab(steel, -40, -12, 20, 5, 2); slab('#5b6575', -33, -8, 3, 3, 0); }
    }

    if (chassis === 'Rifle') {
      const b = parts.Barrel, mag = parts.Magazine, fat = PELLETS.test(b), scope = /Marksman|Sniper/.test(b), guard = Math.min(30, l - 44);
      if (b === 'Gatling') for (let i = 0; i < 3; i++) { const y = Math.sin(turn + i * 2.1) * 5; slab(Math.cos(turn + i * 2.1) > 0 ? steel : '#4b5463', 26, y - 2.2, l - 26, 4, 1); } else slab(steel, 26, fat ? -5 : b === 'LMG' ? -4.5 : -3.2, l - 26, fat ? 9 : b === 'LMG' ? 8 : 5.5, 1.5);
      if (b === 'Gatling') { slab(dark, 24, -9, 9, 18, 2); slab('#5b6575', l - 9, -8, 5, 16, 2); } else if (fat) { slab(dark, 32, 1, guard, 9, 3); if (b === 'Wide Scatter') shape(steel, l - 8, -5, l, -9, l, 8, l - 8, 4); } else {
        slab(dark, 24, -7, guard, 13, 2.5); for (let i = 0; i < 3; i++) slab('#0f1319', 29 + i * 7, -3, 4, 3, 1.5);
        slab('#39414e', l - 9, -4.6, 9, 8, 1.5); slab('#0f1319', l - 6.5, -3, 1.6, 5, 0);
        if (b === 'LMG') { cx.save(); cx.strokeStyle = '#39414e'; cx.lineWidth = 2.6; cx.beginPath(); cx.moveTo(52, 5); cx.lineTo(46, 20); cx.moveTo(54, 5); cx.lineTo(60, 20); cx.stroke(); cx.restore(); }
      }
      if (mag === 'High Capacity') { oval(dark, 16, 18, 12, 12, true); oval('#39414e', 16, 18, 5, 5, true); } else if (mag === 'Shell Loading') for (let i = 0; i < 5; i++) slab('#e2452a', -12 + i * 6, -5, 4, 8, 1); else if (mag !== 'Bolt Action') { const h = mag === 'Lightweight' ? 15 : 25; shape(dark, 10, 6, 21, 6, 24, 6 + h * 0.6, 27, 6 + h, 16, 8 + h, 12, 6 + h * 0.6); }
      shape(dark, -12, 5, -3, 5, -7, 23, -17, 23);
      cx.save(); cx.strokeStyle = '#39414e'; cx.lineWidth = 2; cx.beginPath(); cx.arc(2, 8, 5.5, 0, 3.2); cx.stroke(); cx.restore();
      shape(steel, -20, -9, 28, -9, 30, -2, 30, 7, -20, 7); slab(dark, -18, 0, 46, 7, 1.5);
      for (let i = 0; i < 9; i++) slab('#39414e', -16 + i * 5, -11.5, 3, 3, 0);
      if (mag === 'Shell Loading') for (let i = 0; i < 5; i++) slab('#e2452a', -12 + i * 6, -6, 4, 8, 1);
      if (mag === 'Bolt Action') { slab(steel, -2, -7, 14, 3, 1); oval('#d3dae6', -3, -1, 2.6, 2.6, true); }
      if (scope) { slab('#39414e', -2, -14, 4, 4, 0); slab('#39414e', 16, -14, 4, 4, 0); slab(dark, -10, -21, 38, 8, 3); slab(dark, 24, -23, 9, 12, 2); oval('#7fd0ff', 32, -17, 1.5, 4.5); } else { slab('#39414e', 20, -15, 2.5, 5, 0); slab(dark, -8, -17, 14, 7, 2); oval('#ff5a36', 5, -13.5, 1.2, 2); }
      slab(glow, 22, 2, 5, 2.5, 1);
    } else if (chassis === 'Launcher') {
      const n = { 'Double Barrel': 2, 'Triple Barrel': 3, 'Quad Barrel': 4, 'Penta Barrel': 5, 'Hexa Barrel': 6 }[parts.Barrel] || 1, rows = n > 3 ? Math.ceil(n / 2) : n, th = n === 1 ? 20 : 30 / rows;
      for (let i = 0; i < rows; i++) {
        const y = -th * rows / 2 + i * th;
        slab(ramp(cx, 0, y, 0, y + th, '#c9d1de', '#7b8596', '#3e4653'), -4, y, l + 1, th - 1, Math.min(4, th / 3));
        if (ammo > i * (n > 3 ? 2 : 1)) shape(glow, l - 4, y + 2, l + 5, y + th / 2 - 0.5, l - 4, y + th - 3);
      }
      slab('#39414e', 14, -th * rows / 2 - 1, 6, th * rows + 1, 2); slab('#39414e', l - 14, -th * rows / 2 - 1, 5, th * rows + 1, 2);
      slab(dark, -18, -10, 30, 20, 3); shape(dark, -10, 9, 0, 9, -4, 27, -14, 27); shape(dark, 26, th * rows / 2 - 2, 34, th * rows / 2 - 2, 32, th * rows / 2 + 13, 25, th * rows / 2 + 13);
      slab(dark, 2, -th * rows / 2 - 10, 16, 9, 2); oval('#7fd0ff', 17, -th * rows / 2 - 5.5, 1.3, 3);
    } else {
      const k = Math.min(1, heat / now.C), warm = hot ? '#ff5a36' : glow, lens = parts.Lens, cooler = parts.Cooling;
      slab(dark, 20, -8, l - 30, 16, 3);
      const coils = parts.Emitter === 'Overcharged' ? 6 : 4, room = l - 36;
      for (let i = 0; i < coils; i++) { const x = 24 + (i * room) / coils; slab(steel, x, -11, 4, 22, 2); }
      cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.25 + 0.75 * k; cx.fillStyle = warm; for (let i = 0; i < coils; i++) cx.fillRect(29 + (i * room) / coils, -6, Math.max(2, room / coils - 6), 12); cx.restore();
      const w = lens === 'Wide' ? 15 : lens === 'Focused' ? 6 : 10; shape(steel, l - 12, -8, l - 1, -w, l - 1, w, l - 12, 8);
      if (lens === 'Prism') shape('#dff4ff', l - 2, -8, l + 7, 0, l - 2, 8); else oval(glow, l - 1, 0, 2.2, w - 2);
      shape(dark, -10, 7, 0, 7, -4, 25, -14, 25);
      shape(steel, -20, -11, 20, -11, 24, -6, 24, 9, -20, 9); slab('#0c0f14', -12, -6, 30, 8, 2); cx.fillStyle = k > 0.8 || hot ? '#ff5a36' : k > 0.5 ? '#ffb020' : '#1c9be8'; cx.fillRect(-10.5, -4.5, 27 * k, 5);
      if (cooler === 'Expanded Sink') for (let i = 0; i < 6; i++) slab('#5b6575', -17 + i * 6, -19, 3.5, 9, 1); else if (cooler === 'Phase-Change') { slab('#8fd3ff', -16, -21, 28, 9, 4.5); } else for (let i = 0; i < (cooler === 'Rapid Vent' ? 5 : 3); i++) slab('#39414e', -14 + i * 7, -14, 4.5, 4, 1);
    }
    cx.restore();
  }

  function draw() {
    const room = () => bg.width && cx.drawImage(bg, 0, 0, view, H);
    cx.save(); room();
    if (shake > 0.2 && !reduced) { cx.translate(rand(-shake, shake) * 0.5, rand(-shake, shake) * 0.5); room(); }
    const rx = GUN.x + now.R * PX, col = colour();
    if (rx < view - 24) {
      cx.strokeStyle = 'rgba(255,90,54,0.8)'; cx.lineWidth = 1.5; cx.setLineDash([6, 6]); cx.beginPath(); cx.moveTo(rx, 18); cx.lineTo(rx, FLOOR); cx.stroke(); cx.setLineDash([]);
      const size = Math.max(13, 11 * px); cx.font = `600 ${size}px "Barlow Condensed", sans-serif`; const left = rx > view - 70; cx.textAlign = left ? 'right' : 'left'; cx.fillStyle = '#ffb8a6'; cx.fillText('Range', rx + (left ? -6 : 6), 94);
    }
    for (const b of bits) if (b.smoke) { const k = b.age / b.life; cx.globalAlpha = 0.3 * (1 - k); oval('#c5ccd8', b.x, b.y, b.size * (0.6 + k), b.size * (0.6 + k)); }
    cx.globalAlpha = 1;
    targets.forEach(drawTarget);
    for (const f of falls) { cx.save(); cx.globalAlpha = Math.min(1, (1.3 - f.age) * 3); cx.translate(f.x, f.y); cx.rotate(f.rot); cx.translate(0, f.part === 'head' ? 42 : 24); dummy('', f.part); cx.restore(); }

    for (const s of shots) {
      cx.save(); cx.translate(s.x, s.y); cx.rotate(s.stuck ? 0.5 : Math.atan2(s.vy, s.vx)); cx.strokeStyle = '#0c0f14'; cx.lineWidth = 1;
      shape('#4b5463', -9, -2, -13, -6, -8, -6, -5, -3); shape('#4b5463', -9, 2, -13, 6, -8, 6, -5, 3);
      slab(ramp(cx, 0, -4, 0, 4, '#e8ecf3', '#8b95a6'), -9, -3.6, 14, 7.2, 2); shape(s.stuck && Math.floor(s.age * 8) % 2 ? '#ffffff' : col, 4, -3.6, 11, 0, 4, 3.6);
      cx.restore();
    }
    drawGun();
    const wait = reload > 0 ? 1 - reload / now.L : hot ? 2 - (2 * heat) / now.C : 0;   // reloading, or cooling down
    if (wait > 0) { cx.fillStyle = 'rgba(8,10,14,0.85)'; cx.fillRect(GUN.x - 30, GUN.y - 44, 60, 7); cx.fillStyle = hot ? '#ff5a36' : '#e8ecf3'; cx.fillRect(GUN.x - 29, GUN.y - 43, 58 * Math.min(1, wait), 5); }

    cx.globalCompositeOperation = 'lighter'; cx.lineJoin = 'round';
    const path = (pts) => { cx.beginPath(); pts.forEach(([x, y]) => cx.lineTo(x, y)); cx.stroke(); };
    for (const r of beams) {
      const thick = ({ Wide: 15, Focused: 4, Prism: 3.4 }[parts.Lens] || 6) * rand(0.88, 1.12);
      for (const [w, c, a] of [[3.6, col, 0.13], [1.9, col, 0.35], [1, col, 1], [0.4, '#ffffff', 0.9]]) { cx.globalAlpha = a; cx.strokeStyle = c; cx.lineWidth = thick * w; path(r.pts); }
      halo(cx, r.x, r.y, thick * 4 + 14, col, 0.8); halo(cx, r.pts[0][0], r.pts[0][1], 26, col, 0.6);
    }
    for (const f of fx) {
      const k = 1 - f.age / f.life;
      if (f.kind === 'tracer') {   // a streak that chases its own head to the target
        const long = f.pts.reduce((n, p, i, l) => n + (i ? Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0);
        cx.setLineDash([long, long]); cx.lineDashOffset = -long * (1 - k) * 0.85;
        cx.globalAlpha = 0.4 * k; cx.strokeStyle = col; cx.lineWidth = 7; path(f.pts); cx.globalAlpha = 0.4 + 0.6 * k; cx.strokeStyle = '#fff3d6'; cx.lineWidth = 2; path(f.pts); cx.setLineDash([]);
      }
      if (f.kind === 'flash') {
        const r = (f.big ? 30 : 19) * (0.7 + 0.3 * k);
        halo(cx, f.x, f.y, r * 7, '#ffcf8a', 0.3 * k); halo(cx, f.x, f.y, r * 3, '#ffcf8a', 0.45); cx.save(); cx.translate(f.x, f.y); cx.rotate(f.a); cx.fillStyle = '#fff0c2'; cx.beginPath();
        for (const [x, y] of [[0, -3], [r * 0.5, -r * 0.42], [r * 0.45, -2], [r * 1.35, 0], [r * 0.45, 2], [r * 0.5, r * 0.42], [0, 3]]) cx.lineTo(x, y);
        cx.fill(); cx.restore();
      }
      if (f.kind === 'boom') {
        const r = 2 * M * (1 - k * k * 0.75);
        halo(cx, f.x, f.y, r * 2.6, '#ff9a3d', k * 0.5); halo(cx, f.x, f.y, r * 1.15, col, k * 0.9); halo(cx, f.x, f.y, r * 0.7, '#fff6dd', k);
        cx.globalAlpha = k * 0.7; cx.strokeStyle = '#fff3d6'; cx.lineWidth = 3 * k; cx.beginPath(); cx.arc(f.x, f.y, r, 0, 7); cx.stroke();
      }
      if (f.kind === 'arc') {
        const pts = [[f.a.x, f.a.y - 28]]; for (let i = 1; i < 7; i++) pts.push([f.a.x + ((f.b.x - f.a.x) * i) / 7, f.a.y - 28 + ((f.b.y - f.a.y) * i) / 7 + rand(-13, 13)]); pts.push([f.b.x, f.b.y - 28]);
        cx.globalAlpha = k * 0.4; cx.strokeStyle = PAYLOAD.Electric; cx.lineWidth = 6; path(pts); cx.globalAlpha = k; cx.strokeStyle = '#e6fdff'; cx.lineWidth = 1.6; path(pts);
      }
      cx.globalAlpha = 1;
    }
    for (const b of bits) if (b.glow) { cx.globalAlpha = 1 - b.age / b.life; oval(b.col, b.x, b.y, b.size, b.size); }
    cx.globalCompositeOperation = 'source-over';
    for (const b of bits) if (!b.glow && !b.smoke) { cx.globalAlpha = Math.min(1, 2 - (2 * b.age) / b.life); cx.fillStyle = b.col; cx.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.casing ? b.size * 2 : b.size, b.size); }
    cx.textAlign = 'center'; cx.lineJoin = 'round';
    for (const n of nums) {
      const k = n.age / 0.7, out = 1 - (1 - k) ** 3, size = Math.max(15, 13 * px) * (1 - k * 0.45) * (n.head ? 1.3 : 1) * (1 + Math.max(0, 1 - n.age / 0.1) * 0.6);   // pops in big
      cx.globalAlpha = Math.min(1, 2 - 2 * k); cx.font = `700 ${size}px "Barlow Condensed", sans-serif`; cx.lineWidth = 3; cx.strokeStyle = '#071018'; cx.fillStyle = n.head ? '#ffd34d' : '#4cc0ff';
      const x = n.x + n.to * out, y = n.y - out * 50, v = `-${n.v.toFixed(1)}`; cx.strokeText(v, x, y); cx.fillText(v, x, y);
    }
    cx.globalAlpha = 1;
    drawCrosshair();
    cx.restore();
    $('[data-dps]').textContent = Math.round(log.reduce((n, l) => n + l[1], 0) / 3);
    $('[data-ammo]').textContent = chassis === 'Beam' ? (hot ? 'Overheated' : `${Math.round((heat / now.C) * 100)}%`) : reload > 0 && parts.Magazine !== 'Shell Loading' ? 'Reloading' : `${ammo} / ${now.C}`;
  }

  // ---------- running ----------
  let running = false, last = 0, seen = false, started = !reduced, keyAim = 0;
  function frame(t) {
    if (!running) return;
    let dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (stop > 0) { stop -= dt; dt *= 0.15; }
    step(dt); draw(); requestAnimationFrame(frame);
  }
  function run() {
    const on = seen && started && !document.hidden;
    if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    if (!on) running = false;
    if (on) audio?.resume(); else audio?.suspend();
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.15 }).observe(cv);
  document.addEventListener('visibilitychange', run);
  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    view = cv.clientWidth < 560 ? 600 : W; px = view / Math.max(1, cv.clientWidth);
    const k = cv.width / view; paintRoom(k); cx.setTransform(k, 0, 0, k, 0, 0); draw();
  }
  new ResizeObserver(fit).observe(cv);

  function control(on) {
    manual = on; held = pressed = letGo = false; started = true; keyAim = 0;
    root.classList.toggle('is-manual', on);
    $('[data-take]').textContent = on ? 'Auto-fire' : 'Take control'; $('[data-mute]').hidden = !on;
    if (on) wake();
    rearm();
    if (on) cv.focus({ preventScroll: true });
    run();
  }
  const point = (e) => { const r = cv.getBoundingClientRect(), k = view / r.width; mark = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; aim = Math.max(-1.1, Math.min(0.5, Math.atan2(mark.y - GUN.y, Math.max(20, mark.x - GUN.x)))); };
  cv.addEventListener('pointermove', (e) => manual && point(e));
  cv.addEventListener('pointerdown', (e) => { if (!manual) return; point(e); held = pressed = true; letGo = false; cv.setPointerCapture(e.pointerId); });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { if (manual) letGo = true; });
  cv.addEventListener('keydown', (e) => {
    if (!manual) return;
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { held = pressed = true; letGo = false; } }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); keyAim = e.key === 'ArrowUp' ? -1 : 1; }
    if (e.key.toLowerCase() === 'e' && parts.Detonator === 'Manual') detonate();
  });
  cv.addEventListener('keyup', (e) => { if (e.key === ' ') letGo = true; if (e.key.startsWith('Arrow')) keyAim = 0; });
  cv.addEventListener('blur', () => { if (manual) { held = false; keyAim = 0; } });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.chassis) { saved[chassis] = build; chassis = d.chassis; build = saved[chassis] || defaults(chassis); slot = Object.keys(CHASSIS[chassis].slots)[1]; update(true); }
    if (d.slot) { slot = d.slot; renderSlots(); renderParts(); renderStats(); $(`[data-slot="${slot}"]`).focus({ preventScroll: true }); }
    if (d.part) { build = { ...build, [slot]: Number(d.part) }; update(); $(`[data-part="${d.part}"]`).focus({ preventScroll: true }); }
    if ('random' in d) { build = Object.fromEntries(Object.entries(CHASSIS[chassis].slots).map(([s, l]) => [s, Math.floor(Math.random() * l.length)])); update(); }
    if ('reset' in d) { build = defaults(chassis); update(); }
    if ('take' in d) control(!manual);
    if ('boom' in d) detonate();
    if ('mute' in d) { muted = !muted; b.textContent = muted ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!muted)); if (audio) level.gain.value = muted ? 0 : VOLUME; }
  });
  // hover or focus a part to see what it would change before you fit it
  const peek = (e) => { const b = e.target.closest?.('[data-part]'); if (b) { const i = Number(b.dataset.part); renderStats(i); describe(i); } };
  const unpeek = (e) => { if (e.target.closest?.('[data-part]')) { renderStats(); describe(build[slot]); } };
  root.addEventListener('pointerover', (e) => e.pointerType === 'mouse' && peek(e));
  root.addEventListener('pointerout', (e) => e.pointerType === 'mouse' && unpeek(e));
  root.addEventListener('focusin', peek);
  root.addEventListener('focusout', unpeek);

  // two builds from the finished game, read off its own screens
  const check = (c, b, want) => { const s = stats(c, Object.fromEntries(Object.entries(CHASSIS[c].slots).map(([k, l]) => [k, l.findIndex((p) => p[0] === b[k])]))); for (const k in want) console.assert(Math.abs(s[k] - want[k]) < 0.0051, `${c} ${k}: ${s[k]}, game says ${want[k]}`); };
  check('Rifle', { Stock: 'Skeleton', Barrel: 'Marksman', Trigger: 'Full Auto', Magazine: 'High Capacity', Payload: 'Slug' }, { D: 9.94, R: 219.69, F: 4.55, L: 1.94, A: 84, S: 18, C: 61 });
  check('Beam', { Stock: 'Thermal', Emitter: 'Overcharged', Regulator: 'Heavy-Cycle', Lens: 'Focused', Cooling: 'Rapid Vent', Payload: 'Fire' }, { D: 3.27, R: 126.64, F: 11.38, L: 2.38, A: 94, S: 59 });

  update(true); control(false);
  if (reduced) { started = false; $('[data-take]').textContent = 'Start the range'; }
})();
