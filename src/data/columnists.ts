export interface ColumnistProfile {
  slug: string;
  name: string;
  photoUrl: string;
  objectPosition: string;
  columnTitle: string;
  headline: string;
  presentation: string;
  // Existing author IDs: local seed ID and, when known, the Supabase author ID.
  authorIds: string[];
}

export const COLUMNISTS: ColumnistProfile[] = [
  {
    slug: 'allan-lucas',
    name: 'Allan Lucas',
    photoUrl: '/images/allan-lucas.webp',
    objectPosition: '50% 0%',
    columnTitle: 'A Conta do Poder',
    headline: 'Quem manda no seu negócio quando uma plataforma muda o algoritmo?',
    presentation:
      'Allan Lucas é empresário e fundador do Além do Bilhão. Na coluna A Conta do Poder, ele investiga como decisões de governos e grandes empresas afetam quem empreende no Brasil. De uma tarifa de importação a uma mudança no feed, Allan acompanha o caminho do dinheiro até a margem de quem vende.',
    authorIds: ['user_2', 'c8e812f9-e46d-436c-b5ad-c31cb169efcc'],
  },
];
