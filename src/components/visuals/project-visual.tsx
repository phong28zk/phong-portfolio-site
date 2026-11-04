import { flowDiagrams, type ProjectVisualId } from '../../content/work-visuals'
import { FlowDiagram } from './flow-diagram'
import { HonestyLedger } from './honesty-ledger'

/** The picture shown inside a project's open row: its flow diagram, plus the ledger for the skill packs. */
export function ProjectVisual({ id }: { id: ProjectVisualId }) {
  return (
    <div className="space-y-6 pb-8">
      <FlowDiagram data={flowDiagrams[id]} />
      {id === 'skill-packs' && <HonestyLedger />}
    </div>
  )
}
