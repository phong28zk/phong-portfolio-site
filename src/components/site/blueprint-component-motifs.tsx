import { Dim } from './blueprint-symbols'

/*
 * Material Design 3 style component specs for the blueprint sheets: each
 * component drawn as a line wireframe with its spec labels (sizes, shape
 * tokens, states). Same monochrome style as the other motifs; each sits in a
 * box from 0,0 recorded in blueprint-motif-field.tsx.
 */

/** Large FAB: 96dp square, corner 28, icon centred. */
export function FabSpec() {
  return (
    <>
      <rect x="0" y="0" width="96" height="96" rx="28" />
      <path d="M48 32V64M32 48H64" />
      <Dim x1={0} x2={96} y={112} label="96dp" />
      <text x="0" y="132">FAB / large · shape: xl</text>
    </>
  )
}

/** Switch, on and off, with handle sizes. */
export function SwitchSpec() {
  return (
    <>
      <rect x="0" y="0" width="52" height="32" rx="16" />
      <circle cx="36" cy="16" r="12" />
      <path d="M31 16L35 20L42 12" />
      <rect x="80" y="0" width="52" height="32" rx="16" />
      <circle cx="96" cy="16" r="8" />
      <text x="0" y="50">selected</text>
      <text x="80" y="50">unselected</text>
      <text x="0" y="68">switch · 52x32 · handle 24/16</text>
    </>
  )
}

/** Filter, assist and input chips. */
export function ChipSet() {
  const chip = (x: number, w: number, label: string, check = false) => (
    <g>
      <rect x={x} y="0" width={w} height="32" rx="8" />
      {check && <path d={`M${x + 10} 16L${x + 14} 20L${x + 22} 12`} />}
      <text x={x + (check ? 28 : 14)} y="20">{label}</text>
    </g>
  )
  return (
    <>
      {chip(0, 82, 'filter', true)}
      {chip(92, 70, 'assist')}
      {chip(172, 84, 'input  x')}
      <text x="0" y="52">chips · h 32dp · corner 8</text>
    </>
  )
}

/** Elevated card: media, headline, supporting text, actions. */
export function CardSpec() {
  return (
    <>
      <rect x="0" y="0" width="180" height="200" rx="12" />
      <rect x="0" y="0" width="180" height="90" rx="12" />
      <path d="M0 90L60 40L100 70L130 50L180 90" />
      <text x="16" y="114">Headline</text>
      <path d="M16 128H150M16 140H120" />
      <rect x="96" y="160" width="68" height="28" rx="14" />
      <text x="130" y="178" textAnchor="middle">Action</text>
      <text x="0" y="218">card / elevated · corner 12</text>
    </>
  )
}

/** Slider with value indicator and ticks. */
export function SliderSpec() {
  return (
    <>
      <path d="M0 40H200" />
      <rect x="0" y="36" width="120" height="8" rx="4" />
      <path d="M120 28V52" />
      <path d="M104 4H136V20L120 28L104 20Z" />
      <text x="120" y="16" textAnchor="middle">60</text>
      {[150, 175, 200].map((x) => <circle key={x} cx={x} cy="40" r="1.5" />)}
      <text x="0" y="70">slider · track 16 · handle 4x44</text>
    </>
  )
}

/** Outlined text field with floating label, helper text and caret. */
export function TextFieldSpec() {
  return (
    <>
      <path d="M12 0H4A4 4 0 0 0 0 4V52A4 4 0 0 0 4 56H216A4 4 0 0 0 220 52V4A4 4 0 0 0 216 0H64" />
      <text x="16" y="4">Email</text>
      <text x="16" y="34">phong@...</text>
      <path d="M78 20V40" />
      <text x="16" y="74">supporting text</text>
      <Dim x1={0} x2={220} y={96} label="text-field / outlined · h 56" />
    </>
  )
}

/** Checkbox and radio, selected and not. */
export function SelectionControls() {
  return (
    <>
      <rect x="0" y="0" width="18" height="18" rx="2" />
      <path d="M4 9L8 13L14 5" />
      <rect x="34" y="0" width="18" height="18" rx="2" />
      <circle cx="85" cy="9" r="10" />
      <circle cx="85" cy="9" r="5" />
      <circle cx="119" cy="9" r="10" />
      <circle className="bp-cl" cx="9" cy="9" r="20" />
      <text x="0" y="46">checkbox · radio · state layer 40</text>
    </>
  )
}

/** Navigation bar: four destinations, the active one in a pill indicator. */
export function NavigationBarSpec() {
  const items = ['Home', 'Work', 'Me', 'Kit']
  return (
    <>
      <rect x="0" y="0" width="280" height="80" />
      {items.map((label, i) => {
        const cx = 35 + i * 70
        return (
          <g key={label}>
            {i === 0 && <rect x={cx - 32} y="12" width="64" height="32" rx="16" />}
            <rect x={cx - 10} y="18" width="20" height="20" rx="3" />
            <text x={cx} y="62" textAnchor="middle">{label}</text>
          </g>
        )
      })}
      <text x="0" y="100">navigation-bar · h 80 · indicator 64x32</text>
    </>
  )
}

/** Snackbar with an action. */
export function SnackbarSpec() {
  return (
    <>
      <rect x="0" y="0" width="260" height="48" rx="4" />
      <text x="16" y="28">Message sent</text>
      <text x="196" y="28">UNDO</text>
      <text x="0" y="68">snackbar · corner 4 · 4s</text>
    </>
  )
}

/** Segmented button, one segment selected. */
export function SegmentedButtonSpec() {
  const labels = ['Day', 'Week', 'Month']
  return (
    <>
      <rect x="0" y="0" width="240" height="40" rx="20" />
      <path d="M80 0V40M160 0V40" />
      <path d="M14 20L18 24L26 16" />
      {labels.map((l, i) => <text key={l} x={i * 80 + (i === 0 ? 50 : 40)} y="25" textAnchor="middle">{l}</text>)}
      <text x="0" y="60">segmented-button · h 40</text>
    </>
  )
}

/** Top app bar with nav icon, title, actions and a badge. */
export function TopAppBarSpec() {
  return (
    <>
      <rect x="0" y="0" width="300" height="64" />
      <path d="M16 24H36M16 32H36M16 40H36" />
      <text x="56" y="37">Title large</text>
      <circle cx="236" cy="32" r="10" />
      <rect x="262" y="22" width="20" height="20" rx="3" />
      <circle cx="282" cy="22" r="5" />
      <text x="0" y="84">top-app-bar / small · h 64 · badge 6</text>
    </>
  )
}
