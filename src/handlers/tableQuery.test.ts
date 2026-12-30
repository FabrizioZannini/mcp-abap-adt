import { buildTableQuery } from './handleGetTableContents';

describe('buildTableQuery', () => {
  it('keeps the plain select without fields or filters', () => {
    expect(buildTableQuery('EKKO')).toBe('SELECT * FROM EKKO');
    expect(buildTableQuery('EKKO', [], [])).toBe('SELECT * FROM EKKO');
  });

  it('adds columns and AND conditions', () => {
    expect(
      buildTableQuery('EKPO', ['ebeln', 'matnr'], [
        { field: 'ebeln', value: '5400001474' },
        { field: 'matnr', operator: 'like', value: '0%' },
      ]),
    ).toBe("SELECT EBELN, MATNR FROM EKPO WHERE EBELN = '5400001474' AND MATNR LIKE '0%'");
  });

  it('escapes quotes so a value cannot leave its literal', () => {
    expect(buildTableQuery('T', undefined, [{ field: 'A', value: "x' OR A <> '" }])).toBe(
      "SELECT * FROM T WHERE A = 'x'' OR A <> '''",
    );
  });

  it.each([
    [['A B'], undefined],
    ['A', undefined],
    [undefined, [{ field: 'A = 1 OR B', value: '1' }]],
    [undefined, [{ field: 'A', operator: 'IN', value: '1' }]],
    [undefined, [{ field: 'A', value: 1 }]],
    [undefined, [{ field: 'A', value: 'x\ny' }]],
    [undefined, [null]],
  ])('rejects invalid input %#', (fields: any, filters: any) => {
    expect(() => buildTableQuery('T', fields, filters)).toThrow();
  });
});
