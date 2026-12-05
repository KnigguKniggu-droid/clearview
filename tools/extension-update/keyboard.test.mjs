import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { parse } from 'acorn';

// Exercise the actual adapter without importing the remote-only browser runner.
const source = readFileSync(new URL('../../tests/browser/extension-update-runtime.mjs', import.meta.url), 'utf8');
const ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module' });
const node = ast.body.find(item => item.type === 'FunctionDeclaration' && item.id.name === 'nativeKey');
assert(node, 'The native key adapter must exist.');
const context = vm.createContext({});
vm.runInContext(source.slice(node.start, node.end), context);

for (const [name, key, shift, expectedModifiers, virtualKey] of [
  ['Tab advances focus without modifiers', 'Tab', false, 0, 9],
  ['Shift+Tab uses the CDP Shift bit, not Alt', 'Tab', true, 8, 9],
  ['Enter activates without a modifier', 'Enter', false, 0, 13],
]) {
  test(name, async () => {
    const calls = [];
    await context.nativeKey({ send: async (method, params) => calls.push({ method, ...params }) }, key, shift);
    assert.equal(calls.length, 2);
    for (const [index, type] of ['keyDown', 'keyUp'].entries()) {
      assert.equal(calls[index].method, 'Input.dispatchKeyEvent');
      assert.equal(calls[index].type, type);
      assert.equal(calls[index].key, key);
      assert.equal(calls[index].code, key);
      assert.equal(calls[index].windowsVirtualKeyCode, virtualKey);
      // CDP's documented bit field is Alt=1, Ctrl=2, Meta=4, Shift=8.
      assert.equal(calls[index].modifiers, expectedModifiers);
    }
    assert.equal(calls[0].text, key === 'Enter' ? '\r' : undefined);
    assert.equal(calls[0].unmodifiedText, key === 'Enter' ? '\r' : undefined);
    assert.equal(calls[1].text, undefined);
  });
}
