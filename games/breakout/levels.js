// Level-Layouts als Daten. Jede Zeile hat 10 Zeichen:
// '.' leer, '1'-'6' normaler Baustein (Farbe), 'H' hart (2 Treffer), 'X' unzerstörbar.
export const LEVELS = [
  {
    name: 'Kubisch',
    rows: [
      '..........',
      '1111111111',
      '2222222222',
      '3333333333',
      '4444444444',
      '5555555555',
    ],
  },
  {
    name: 'Schachbrett',
    rows: [
      '1.1.1.1.1.',
      '.2.2.2.2.2',
      '3.3.3.3.3.',
      '.4.4.4.4.4',
      '5.5.5.5.5.',
      '.6.6.6.6.6',
      'HHHHHHHHHH',
    ],
  },
  {
    name: 'Pyramide',
    rows: [
      '....11....',
      '...2222...',
      '..333333..',
      '.44444444.',
      '5555555555',
      '..........',
      'H..H..H..H',
    ],
  },
  {
    name: 'Doppelspalt',
    rows: [
      '6666666666',
      '5555555555',
      '4444444444',
      '..........',
      'XXX.XX.XXX',
      '..........',
      '1111111111',
    ],
  },
  {
    name: 'Diamant',
    rows: [
      '....HH....',
      '...H11H...',
      '..H1221H..',
      '.H123321H.',
      '..H1221H..',
      '...H11H...',
      '....HH....',
      '..........',
      'X........X',
    ],
  },
];
