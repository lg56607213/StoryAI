export const num = (n: number | null | undefined) => (n == null ? '-' : n.toLocaleString('ko-KR'))
export const won = (n: number | null | undefined) => (n == null ? '-' : n.toLocaleString('ko-KR') + '원')
