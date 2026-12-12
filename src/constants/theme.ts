export const C = {
  primary: '#2E7D32',
  primaryDark: '#1B5E20',
  primarySoft: '#E8F5E9',
  expense: '#C62828',
  expenseSoft: '#FFEBEE',
  bg: '#FAF7F0',
  card: '#FFFFFF',
  border: '#E7E1D3',
  text: '#1F2A1F',
  muted: '#6B6F66',
  warn: '#8A5200', // darker than before so warning text passes 4.5:1 on warnSoft
  warnSoft: '#FFF4D6',
} as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const R = 14;
