/** Where the agent wants something new: at the end, unless one of these names an item or a neighbor. */
export interface Position {
  in?: string
  before?: string
  after?: string
}

/** The spot in the run's own lists that a position stands for. */
export interface Slot<T> {
  siblings: T[]
  index: number
  depth: number
}

interface Neighbor<T> {
  entry: T
  siblings: T[]
  depth: number
}

export const toSlotNextTo = <T>(neighbor: Neighbor<T>, position: Position): Slot<T> => {
  const { entry, siblings, depth } = neighbor
  const neighborIndex = siblings.indexOf(entry)
  return { siblings, index: position.before === undefined ? neighborIndex + 1 : neighborIndex, depth }
}
