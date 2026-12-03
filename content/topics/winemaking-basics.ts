// Theory: winemaking basics. Drafted from general WSET Level 3 knowledge and the user's Level 2
// notes (chapter 5), in our own words.
// Check against the course book, then set verified: true.
import type { Topic } from '../../core/src/content.ts';

export default {
  id: 'topic:winemaking-basics',
  title: 'Winemaking basics',
  chapter: 'Winemaking',
  summary: 'The tools every winemaker uses: yeast, temperature, oxygen, SO₂, vessels and oak, lees, MLC, blending, clarification and closures.',
  sections: [
    {
      heading: 'Fermentation and yeast',
      points: [
        'Yeast turn sugar into alcohol, CO₂ and heat, plus aroma compounds.',
        'Ambient (wild) yeast can add complexity but are less predictable; cultured yeast are reliable and chosen for style.',
        'Fermentation stops when sugar runs out, alcohol gets too high (about 15–16%), temperature is too high or low, or the winemaker stops it.',
        'Fermented to dryness, most wines end up between 11.5% and 16% abv: the more sugar in the grapes, the more alcohol.',
      ],
      causes: [{ factor: 'Ambient yeast', effect: 'many strains, slower start', result: 'more complex but riskier fermentation' }],
    },
    {
      heading: 'Adjusting the must',
      points: [
        'Enrichment (chaptalisation): sugar (sucrose or RCGM) is added to the juice before or during fermentation so the yeast make more alcohol. It raises alcohol and body, not sweetness.',
        'Used in cool regions and cool years when grapes cannot ripen enough; tightly limited by law, and not allowed at all in many warm regions.',
        'Acidification (adding tartaric acid) is the warm-region counterpart; deacidification lowers acidity in cool years. In the EU a wine is not normally both enriched and acidified.',
      ],
      causes: [
        { factor: 'Cool year, grapes short of sugar', effect: 'enrichment: sugar added before or during fermentation', result: 'more alcohol and body, still dry' },
        { factor: 'Warm region, grapes short of acid', effect: 'acidification', result: 'fresher, better-balanced wine' },
      ],
      links: ['topic:climate-and-weather', 'topic:white-winemaking'],
    },
    {
      heading: 'Oxygen and sulfur dioxide',
      points: [
        'Protective winemaking keeps oxygen out (inert gas, cool temperatures, SO₂) to keep fresh primary fruit.',
        'Controlled oxygen softens tannins and adds complexity (barrels, racking, micro-oxygenation).',
        'SO₂ is an antioxidant and antiseptic: it protects against oxidation and microbes. Too much smells of struck matches.',
      ],
      causes: [
        { factor: 'Protective handling', effect: 'little oxygen contact', result: 'fresh, fruity, primary aromas' },
        { factor: 'Oxidative handling', effect: 'oxygen reacts with the wine', result: 'nutty, dried-fruit, softer wine' },
      ],
    },
    {
      heading: 'Vessels and oak',
      points: [
        'Inert vessels (stainless steel, concrete lined) add nothing; easy to clean and control temperature.',
        'Oak adds flavour (vanilla, toast, spice) and lets in a little oxygen, which softens tannin and adds complexity.',
        'Effect depends on size (small barriques 225 L give more), age (new gives most), toast level, and origin (French: subtle spice and toast; American: vanilla and coconut). Sizes run from the 225 L barrique to large foudres of 2,000 L or more; staves split and air-dried outdoors give gentler flavour than sawn, kiln-dried wood.',
        'Oak staves or chips in tank are a cheap, quick way to add oak flavour without the oxygen effect.',
        'Toasting: staves are bent over a fire; a longer, hotter toast gives more sweet spice and charred-wood notes.',
        'A new barrel gives the most flavour (vanilla, coconut, charred wood, spice); after two or three fills it has little left to give.',
        'Oak keeps wine in but lets a little air through: slow oxidation brings caramel, dried fruit and nutty notes and softens red tannins. It works faster in small barrels, where more of the wine touches wood; large vats are rarely used for oak flavour.',
      ],
      causes: [
        { factor: 'Small new oak barrels', effect: 'high wood-to-wine contact', result: 'strong vanilla, toast and spice' },
        { factor: 'American oak', effect: 'more lactones', result: 'vanilla and coconut (classic Rioja)' },
        { factor: 'Slow oxygen through barrel walls', effect: 'gentle oxidation', result: 'softer tannins; caramel, dried fruit and nut notes' },
      ],
      links: ['region:es-rioja', 'grape:tempranillo'],
    },
    {
      heading: 'Lees, MLC and blending',
      points: [
        'Lees are dead yeast; long contact adds texture and bready or creamy flavours; stirring (bâtonnage) strengthens the effect.',
        'Gross lees: the heavy deposit that settles within a day or so of fermentation (dead yeast, grape fragments). Usually racked off quickly, as they can give off-flavours such as rotten egg (reduction).',
        'Fine lees: smaller particles that settle slowly. Wine can stay on them for months (sur lie), gaining texture and bready notes, and they help protect it from oxygen.',
        'Malolactic conversion: bacteria turn sharp malic acid into softer lactic acid, adding buttery notes. Standard for reds, a choice for whites.',
        'Blending improves balance, complexity and consistency: varieties, sites, vintages, vessels. Brands blend each vintage so they taste the same every year.',
      ],
      causes: [
        { factor: 'Malolactic conversion', effect: 'malic becomes lactic acid', result: 'softer acidity, buttery notes' },
        { factor: 'Gross lees left too long', effect: 'reductive off-flavours', result: 'wine racked off them soon after fermentation' },
        { factor: 'Months on fine lees', effect: 'texture, bready notes, protection from oxygen', result: 'rounder, more complex whites (Muscadet sur lie, Burgundy)' },
      ],
    },
    {
      heading: 'Clarification, stabilisation and bottling',
      points: [
        'Clarification: settling and racking, fining (bentonite, egg white, gelatine, pea protein) to remove haze or harsh tannin, then filtration.',
        'Some producers skip filtration (or other treatments), feeling it strips character; such wines may be slightly hazy.',
        'Depth filtration removes larger particles; surface (membrane) filtration can remove yeast and bacteria (sterile filtration).',
        'Tartrate stabilisation (chilling) stops harmless crystals forming in bottle; protein stabilisation (bentonite) stops haze in whites.',
        'Closures: natural cork lets in a little oxygen but can carry TCA (cork taint); screwcaps keep fruit fresh and avoid taint; synthetic corks are cheap but less airtight.',
      ],
      causes: [{ factor: 'Sterile filtration', effect: 'removes yeast and bacteria', result: 'needed for wines with residual sugar or no MLC' }],
    },
    {
      heading: 'Storage, maturation and packaging',
      points: [
        'Most wine is stored for under a year, often only months, before bottling; flavours barely change.',
        'Maturation means longer storage, usually in oak: primary fruit develops tertiary notes and tannins integrate.',
        'Glass bottles are still the norm; bag-in-box, plastic bottles and cartons are the alternatives.',
      ],
    },
    {
      heading: 'Ageing in bottle',
      points: [
        'Most wines do not improve in bottle: fruit fades and vegetal notes take over.',
        'Wines that age well have preserving structure (high acidity; sugar in sweet wines; tannin in reds) and, above all, enough flavour concentration to develop.',
        'Whites: colour deepens from lemon to gold to amber; dried apricot, honey, nuts and spice appear.',
        'Reds: colour fades from ruby to garnet to tawny and brown; tannins soften; fig, prune, meat, wet leaves, mushroom and leather appear. A deposit often forms, so old reds are decanted.',
      ],
      causes: [
        { factor: 'High acidity, sugar or tannin plus concentrated fruit', effect: 'wine protected while flavours evolve', result: 'gains complexity for years or decades' },
        { factor: 'Light, simple wine kept too long', effect: 'fruit fades', result: 'dull, vegetal wine' },
      ],
      links: ['topic:storage-service-and-food'],
    },
  ],
  verified: false,
} satisfies Topic;
