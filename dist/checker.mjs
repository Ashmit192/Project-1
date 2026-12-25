// The region in a CIN is a registry code. Some states have several codes.
export const regions = {
  AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh',
  AS: 'Assam', BR: 'Bihar', CH: 'Chandigarh', CT: 'Chhattisgarh', CG: 'Chhattisgarh',
  DD: 'Daman and Diu', DL: 'Delhi', DN: 'Dadra and Nagar Haveli',
  GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana', HP: 'Himachal Pradesh', JK: 'Jammu and Kashmir',
  JH: 'Jharkhand', KA: 'Karnataka', KL: 'Kerala', LA: 'Ladakh', LD: 'Lakshadweep',
  MP: 'Madhya Pradesh', MH: 'Maharashtra', PN: 'Maharashtra', MN: 'Manipur',
  ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OR: 'Odisha', OD: 'Odisha',
  PY: 'Puducherry', PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu',
  TZ: 'Tamil Nadu', TG: 'Telangana', TS: 'Telangana', TR: 'Tripura',
  UP: 'Uttar Pradesh', UR: 'Uttarakhand', UK: 'Uttarakhand', WB: 'West Bengal'
};

export const types = {
  PLC: 'Public limited', PTC: 'Private limited', OPC: 'One person company',
  GOI: 'Central government company', SGC: 'State government company',
  NPL: 'Non-profit (Section 8)', FTC: 'Subsidiary of a foreign company',
  FLC: 'Public subsidiary of a foreign company', GAP: 'Public company limited by guarantee',
  GAT: 'Private company limited by guarantee', ULL: 'Unlimited public company',
  ULT: 'Unlimited private company'
};

function checkLLP(id) {
  const errors = [];
  if (id.length !== 8) errors.push(`An LLPIN needs 8 characters. Found ${[...id].length}.`);
  if (!/^[A-Z]{3}/.test(id)) errors.push('Positions 1–3 must be letters A–Z.');
  if (id[3] !== '-') errors.push('Use a hyphen (-) at position 4, as in AAA-1234.');
  const suffix = id.slice(id.length === 7 && /[0-9]/.test(id[3]) ? 3 : 4);
  if (!/^\d{4}$/.test(suffix)) errors.push('Use exactly 4 digits after the hyphen.');
  return {kind: 'LLPIN', entity: 'LLP', id, errors, valid: !errors.length};
}

function checkCompany(id, currentYear) {
  const errors = [];
  const listing = id[0], industry = id.slice(1, 6), region = id.slice(6, 8);
  const year = id.slice(8, 12), type = id.slice(12, 15), registration = id.slice(15);
  if (id.length !== 21) {
    errors.push(`A CIN needs 21 characters. Found ${[...id].length}.`);
    if (/\s/.test(id)) errors.push('Remove spaces inside the CIN.');
    if (/^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}/.test(id)) {
      errors.push(`The final registration number needs 6 digits. Found ${registration.length} characters.`);
    }
  } else {
    if (!/^[LU]$/.test(listing)) errors.push('Position 1 must be L (listed) or U (unlisted).');
    if (!/^\d{5}$/.test(industry)) errors.push('Industry code at positions 2–6 must be 5 digits.');
    if (!/^[A-Z]{2}$/.test(region)) errors.push('State code at positions 7–8 must be 2 letters.');
    else if (!Object.hasOwn(regions, region)) errors.push(`Unknown state code “${region}” at positions 7–8.`);
    if (!/^\d{4}$/.test(year)) errors.push('Incorporation year at positions 9–12 must be 4 digits.');
    else if (+year < 1850 || +year > currentYear) errors.push(`Year ${year} is outside the expected range of 1850–${currentYear}.`);
    if (!/^[A-Z]{3}$/.test(type)) errors.push('Company type at positions 13–15 must be 3 letters.');
    else if (!Object.hasOwn(types, type)) errors.push(`Unknown company type “${type}” at positions 13–15.`);
    if (!/^\d{6}$/.test(registration)) errors.push('Registration number at positions 16–21 must be 6 digits.');
  }
  const result = {kind: 'CIN', entity: 'Company', id, errors, valid: !errors.length};
  if (result.valid) Object.assign(result, {
    listing: listing === 'L' ? 'Listed' : 'Unlisted', state: regions[region],
    year, type: types[type], industry, registration
  });
  return result;
}

export function check(raw, currentYear = new Date().getFullYear()) {
  const input = raw.trim();
  // Only fold ASCII letters. Unicode uppercase can turn one character into two.
  const id = input.replace(/[a-z]/g, c => c.toUpperCase());
  if (id.length <= 10 && id[3] === '-') return checkLLP(id);
  if (id.length === 21 || /^[LU]\d{2}/.test(id) || /^.\d{5}[A-Z]{2}/.test(id)) {
    return checkCompany(id, currentYear);
  }
  if (id.length === 8 || id[3] === '-' || /^[A-Z]{3}[- .–—]?\d/.test(id)) return checkLLP(id);
  return {id, kind: 'Unknown', entity: 'Unknown', valid: false,
    errors: [`Found ${[...id].length} characters. Use a 21-character CIN or an 8-character LLPIN (AAA-1234).`]};
}

export function checkBatch(text, year = new Date().getFullYear()) {
  const results = [];
  for (const [index, line] of text.split(/\r\n?|\n/).entries()) {
    if (line.trim()) results.push({...check(line, year), line: index + 1, input: line.trim()});
  }
  return results;
}

export function csv(rows) {
  function quote(value) {
    let s = String(value ?? '');
    if (/^[\s\x00-\x1f]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  }
  const header = ['Line', 'Input', 'Identifier', 'Format', 'Entity', 'Listing', 'State',
    'Year', 'Company type', 'Industry code', 'Registration number', 'Errors'];
  return [header, ...rows.map(r => [r.line, r.input, r.id, r.valid ? 'Valid' : 'Invalid',
    r.entity, r.listing, r.state, r.year, r.type, r.industry, r.registration,
    r.errors.join(' ')])].map(row => row.map(quote).join(',')).join('\r\n');
}
