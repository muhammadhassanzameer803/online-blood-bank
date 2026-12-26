/** Who can give red cells to whom. */
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const parts = (group) => ({ letters: group.slice(0, -1).replace('O', ''), positive: group.endsWith('+') });
/** A donor fits when the patient already has every antigen the donor has. */
const canGive = (donor, patient) => {
  const [d, p] = [parts(donor), parts(patient)];
  return [...d.letters].every((letter) => p.letters.includes(letter)) && (!d.positive || p.positive);
};
const donorsFor = (patient) => GROUPS.filter((group) => canGive(group, patient));
const patientsFor = (donor) => GROUPS.filter((group) => canGive(donor, group));

module.exports = { GROUPS, canGive, donorsFor, patientsFor };
