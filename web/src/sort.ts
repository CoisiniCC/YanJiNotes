import { pinyin } from 'pinyin-pro'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

export function titleInitial(title: string): string {
  const text = title.trim()
  if (!text) return '#'
  const first = text[0]
  if (/[A-Za-z]/.test(first)) return first.toUpperCase()
  if (/[0-9]/.test(first)) return '#'
  const initial = pinyin(first, { pattern: 'first', toneType: 'none' }).trim().charAt(0).toUpperCase()
  return /[A-Z]/.test(initial) ? initial : '#'
}

export function compareByInitial(aTitle: string, bTitle: string) {
  const aKey = `${titleInitial(aTitle)}\0${aTitle}`
  const bKey = `${titleInitial(bTitle)}\0${bTitle}`
  return aKey.localeCompare(bKey, 'zh-CN')
}

export type InitialGroup<T> = {
  letter: string
  items: T[]
}

export function groupByInitial<T>(items: T[], getTitle: (item: T) => string): InitialGroup<T>[] {
  const buckets = new Map<string, T[]>()
  for (const item of items) {
    const letter = titleInitial(getTitle(item))
    const list = buckets.get(letter) ?? []
    list.push(item)
    buckets.set(letter, list)
  }
  for (const list of buckets.values()) {
    list.sort((a, b) => compareByInitial(getTitle(a), getTitle(b)))
  }
  const letters = [...LETTERS, '#'].filter((letter) => buckets.has(letter))
  return letters.map((letter) => ({ letter, items: buckets.get(letter) ?? [] }))
}

export function indexLettersFromGroups(groups: InitialGroup<unknown>[]) {
  return groups.map((group) => group.letter)
}
