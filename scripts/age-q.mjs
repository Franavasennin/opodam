// Formato compacto del banco de la AGE: ['NORMA art', enunciado, correcta, f1, f2, f3, claves, 'd'?]
// Sin fuente: ['', enunciado, correcta, f1, f2, f3, explicación, 'd'?]
const NOMBRE = {
  CE: 'CE', LOTC: 'LOTC', DP: 'LO 3/1981', LOPJ: 'LOPJ', L50: 'Ley 50/1997', L19: 'Ley 19/2013',
  L40: 'Ley 40/2015', L39: 'Ley 39/2015', LRBRL: 'LRBRL', RD951: 'RD 951/2005', RD1708: 'RD 1708/2011',
  RD203: 'RD 203/2021', LOPD: 'LO 3/2018', L9: 'Ley 9/2017', LJCA: 'LJCA', LOI: 'LO 3/2007',
  LOVG: 'LO 1/2004', LGTBI: 'Ley 4/2023', LGD: 'RDL 1/2013', L39D: 'Ley 39/2006', EBEP: 'EBEP',
  RD364: 'RD 364/1995', RD365: 'RD 365/1995', L53: 'Ley 53/1984', RD33: 'RD 33/1986', MUFACE: 'RDL 4/2000',
  CLASES: 'RDL 670/1987', ET: 'Estatuto de los Trabajadores', LGSS: 'LGSS', L47: 'Ley 47/2003',
  LOEP: 'LO 2/2012', TCU: 'LO 2/1982', RD462: 'RD 462/2002', LGS: 'Ley 38/2003',
}

export const banco = temas => Object.fromEntries(Object.entries(temas).map(([t, filas]) => [t,
  filas.map(([fuente, enunciado, ok, a, b, c, extra = '', dif]) => {
    if (!fuente) return [enunciado, ok, [a, b, c], extra, '', '', dif]
    const [norma, art] = fuente.split(' ')
    return [enunciado, ok, [a, b, c], `Art. ${art} ${NOMBRE[norma]}.`, fuente, extra, dif]
  })]))
