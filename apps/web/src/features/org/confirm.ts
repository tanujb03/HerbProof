// Typed-name confirmation (screen 28 danger pattern): the share of `name` typed correctly from the
// start (0…1) drives the confirm button's fill; a wrong character stops the fill there.
export function typedShare(name: string, typed: string): number {
  let i = 0;
  while (i < typed.length && i < name.length && typed[i] === name[i]) i++;
  return name.length === 0 ? 0 : i / name.length;
}
