import type { KitGroupData } from '../../content/kit'

/** One kit category: label + count on the left, tech tiles flowing on the right. */
export function KitGroup({ group, items }: KitGroupData) {
  return (
    <div data-reveal className="grid gap-6 border-t border-line/70 py-10 md:grid-cols-[1fr_3fr] md:gap-12">
      <div>
        <h3 className="font-display text-xl font-bold uppercase tracking-tight text-ink">{group}</h3>
        <p className="mt-1 font-mono text-[0.7rem] uppercase tracking-[0.18em] text-papaya">
          {items.length} in the kit
        </p>
      </div>
      <ul className="flex flex-wrap content-start gap-2.5">
        {items.map((item) => (
          <li
            key={item.name}
            data-cursor
            className={
              'px-3 py-2 font-mono text-sm transition-colors duration-200 ' +
              (item.core
                ? 'bg-papaya text-ink-pit hover:bg-papaya-hi'
                : 'border border-line text-muted hover:border-papaya hover:text-papaya')
            }
          >
            {item.name}
          </li>
        ))}
      </ul>
    </div>
  )
}
