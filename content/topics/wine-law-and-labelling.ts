// Theory: wine law and labels. Drafted from general WSET Level 3 knowledge and the user's Level 2
// notes (chapter 4), in our own words.
// Check against the course book, then set verified: true.
import type { Topic } from '../../core/src/content.ts';

export default {
  id: 'topic:wine-law-and-labelling',
  title: 'Wine law and labels',
  chapter: 'Wine law and labelling',
  summary: 'Geographical indications tell you where a wine is from and which rules it follows. The EU has two levels (PDO and PGI); each country adds its own terms.',
  sections: [
    {
      heading: 'What a GI is',
      points: [
        'A geographical indication (GI) is a legally defined growing area. It can be as big as a country or as small as one vineyard.',
        'Not every wine has a GI, but every label must say where it comes from, at least the country.',
        'Outside the EU a GI mostly just says where the grapes grew; growers plant what they like, so styles vary and the grape variety is the better guide.',
        'Inside the EU each GI also carries rules on permitted grapes and winemaking, so the name itself predicts the style.',
        'EU PDO wines often leave the variety off the label: Chablis must be Chardonnay but rarely says so. Wines from outside the EU are usually labelled by variety.',
      ],
      causes: [
        { factor: 'EU GI with rules on grapes and methods', effect: 'every wine of that name follows the same recipe', result: 'the place name tells you the style' },
        { factor: 'New World GI with few rules', effect: 'producers choose varieties freely', result: 'read the variety on the label to predict the style' },
      ],
      links: ['region:fr-burgundy-chablis', 'region:au'],
    },
    {
      heading: 'EU categories',
      points: [
        'PDO (Protected Designation of Origin): smaller areas, stricter rules on grapes, yields, methods and ageing.',
        'PGI (Protected Geographical Indication): larger areas, more freedom (varieties, yields). The range is wide, from cheap high-volume wines to a few outstanding, expensive ones made outside the PDO rules.',
        'Wine without a GI can show variety and vintage but no region smaller than the country (e.g. Vin de France).',
        'If a vintage, variety or region is on the label, at least 85% of the wine must match.',
      ],
    },
    {
      heading: 'Country terms',
      points: [
        'France: AOC / AOP (PDO), IGP (PGI, e.g. Pays d’Oc), Vin de France. Burgundy adds Premier Cru and Grand Cru; Bordeaux uses classifications such as the 1855 Médoc Crus Classés.',
        'Italy: DOCG and DOC (PDO), IGT (PGI). Classico = the historic heart; Superiore = higher alcohol or stricter rules; Riserva = longer ageing.',
        'Spain: DOCa (Rioja, Priorat), DO, Vino de Pago (single estate) for PDO; Vino de la Tierra for PGI.',
        'Germany: Qualitätswein and Prädikatswein (PDO), Landwein (PGI). Prädikat levels by grape sugar at harvest: Kabinett, Spätlese, Auslese, Beerenauslese, Eiswein (same minimum sugar as Beerenauslese), Trockenbeerenauslese.',
        'Austria: DAC for regional typicity; Portugal: DOC and Vinho Regional; Hungary: OEM.',
      ],
      links: ['region:fr', 'region:it', 'region:es', 'region:de', 'region:at'],
    },
    {
      heading: 'Ageing terms in Spain',
      points: [
        'Joven: little or no oak. Roble: some oak, not regulated as strictly.',
        'Red Crianza: at least 2 years of ageing, 6 months in oak (Rioja and Ribera del Duero: 1 year in oak).',
        'Red Reserva: at least 3 years, 1 in oak. Red Gran Reserva: at least 5 years, 18 months in oak (Rioja: 2 years in oak).',
      ],
      links: ['region:es-rioja', 'region:es-ribera-del-duero'],
    },
    {
      heading: 'Outside Europe',
      points: [
        'Most New World countries define geographical boundaries but few rules on grapes or yields.',
        'USA: AVAs; a variety on the label needs at least 75% of it; an AVA needs 85%; a vintage with an AVA needs 95%.',
        'Australia: GIs (zones, regions, sub-regions) and an 85% rule for variety, vintage and GI.',
        'South Africa: Wine of Origin (regions, districts, wards); New Zealand and Chile: GIs and DOs, with 85% rules.',
      ],
      links: ['region:us', 'region:au', 'region:za'],
    },
    {
      heading: 'Vineyard terms on the label',
      points: [
        'Vintage: the year the grapes were picked. It tells you how old the wine is (most wines are best young) and, for prestige regions with variable weather, what kind of year it was.',
        'Southern Hemisphere harvests come about six months before Northern ones, so a 2022 Australian wine is half a year older than a 2022 Californian.',
        'Old vines (vieilles vignes, alte Reben): older vines give fewer grapes, often more concentrated and complex. Not legally defined, so the age behind the claim varies.',
        'Late Harvest: grapes left on the vine well past normal picking, so riper flavours and more sugar; the wine is fuller and more concentrated, and can be anything from dry to sweet.',
        'Botrytis / Noble Rot: grapes concentrated by noble rot; almost always sweet.',
        'Icewine / Eiswein: grapes frozen on the vine and pressed frozen; concentrated sugar and acid, always sweet.',
        'Organic: grapes grown without synthetic fertilisers, herbicides or pesticides (certified).',
      ],
      causes: [
        { factor: 'Fewer grapes on old vines', effect: 'the vine’s resources go into a smaller crop', result: 'more concentrated, complex wine' },
        { factor: 'Late harvest', effect: 'extra hang time raises sugar and ripeness', result: 'fuller, riper wine, dry or sweet' },
      ],
      links: ['topic:sweet-winemaking', 'region:au', 'region:us-california'],
    },
    {
      heading: 'Other label terms',
      points: [
        'Sweetness words: sec / trocken / seco (dry), demi-sec / halbtrocken / feinherb (off-dry to medium), moelleux, doux, dolce (sweet).',
        '"Reserve" and "Estate" have no legal meaning in most countries; exceptions include Spanish Reserva, Italian Riserva and South African Estate Wine.',
        'Organic and biodynamic claims need certification.',
      ],
    },
  ],
  verified: false,
} satisfies Topic;
