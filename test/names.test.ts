import { describe, expect, it } from 'vitest';
import { splitNames } from '../src/lib/names';

describe('names typed into one box', () => {
  it('turn into names at each comma, semicolon or new line; the unfinished rest stays', () => {
    expect(splitNames('Zoë Example')).toEqual({ names: [], rest: 'Zoë Example' });
    expect(splitNames('Zoë Example,')).toEqual({ names: ['Zoë Example'], rest: '' });
    expect(splitNames('Zoë Example, Pete Ex')).toEqual({ names: ['Zoë Example'], rest: 'Pete Ex' });
    expect(splitNames('Ann; Pete\nJo, ')).toEqual({ names: ['Ann', 'Pete', 'Jo'], rest: '' });
    expect(splitNames(' , ,Ann,,')).toEqual({ names: ['Ann'], rest: '' });
  });

  it('take the rest too on Enter or Add', () => {
    expect(splitNames('Ann, Pete Example ', true)).toEqual({ names: ['Ann', 'Pete Example'], rest: '' });
    expect(splitNames('  ', true)).toEqual({ names: [], rest: '' });
  });
});
