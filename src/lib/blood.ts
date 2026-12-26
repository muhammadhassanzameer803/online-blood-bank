export const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const parts = (g: string) => ({ letters: g.slice(0, -1).replace('O', ''), positive: g.endsWith('+') });
/** A donor fits when the patient already has every antigen the donor has. */
export const canGive = (donor: string, patient: string) => {
  const [d, p] = [parts(donor), parts(patient)];
  return [...d.letters].every((letter) => p.letters.includes(letter)) && (!d.positive || p.positive);
};
export const donorsFor = (patient: string) => GROUPS.filter((g) => canGive(g, patient));
export const patientsFor = (donor: string) => GROUPS.filter((g) => canGive(donor, g));
