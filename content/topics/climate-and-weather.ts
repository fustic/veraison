// Theory: the vine, climate and weather. Drafted from general WSET Level 3 knowledge and the
// user's Level 2 notes (chapter 4), in our own words. Check against the course book, then set verified: true.
import type { Topic } from '../../core/src/content.ts';

export default {
  id: 'topic:climate-and-weather',
  title: 'Climate, weather and ripening',
  chapter: 'The vineyard',
  summary:
    'Heat, sunlight and water decide how ripe grapes get. Climate is the long-term pattern of a place; weather is what happens in a given year and explains vintage variation.',
  sections: [
    {
      heading: 'What the vine needs',
      points: [
        'Sunlight, heat, water, carbon dioxide and nutrients. Photosynthesis turns CO₂ and water into sugar using sunlight.',
        'Growth starts at about 10 °C; photosynthesis works best between roughly 18 and 33 °C. Above that the vine shuts down to save water.',
        'Too much vigour (water, nitrogen) means leaves and shoots grow at the expense of the fruit; a little stress focuses the vine on ripening.',
        'A vine is a long-lived plant: 60 years or more is common. Each year it repeats the same cycle of growth and winter rest.',
        'Nearly all wine comes from varieties of one European species; the varieties differ in colour, size and flavour of their grapes.',
      ],
      causes: [{ factor: 'Moderate water and nutrient stress', effect: 'shoot growth slows before veraison', result: 'energy goes into the grapes: smaller berries, more concentration' }],
    },
    {
      heading: 'The grape',
      points: [
        'Stems and seeds: rich in bitter tannin. Crushing or pressing them hard pulls that bitterness into the wine.',
        'Skin (and just under it): most of the aroma compounds, plus colour and tannin. Black grapes carry far more colour and tannin than white ones.',
        'Pulp: mostly water and sugar, with acid and some flavour. In almost every variety it is colourless, so a red wine’s colour comes from soaking the skins; the rare red-fleshed grapes are called teinturiers.',
        'A white wine can be made from black grapes if the juice is pressed off the skins quickly (Champagne’s blanc de noirs).',
      ],
      causes: [
        { factor: 'Rough handling of stems and seeds', effect: 'harsh tannins extracted', result: 'bitter wine' },
        { factor: 'Juice left in contact with black skins', effect: 'colour and tannin dissolve into it', result: 'red wine; little contact gives rosé, none gives white' },
      ],
      links: ['grape:alicante-bouschet', 'topic:red-winemaking', 'topic:rose-winemaking'],
    },
    {
      heading: 'The growing cycle',
      points: [
        'Winter dormancy (Nov–Mar in the north): the vine rests; pruning is done now.',
        'Budburst (Mar–Apr): sensitive to spring frost.',
        'Flowering and fruit set (May–Jun): needs warm, dry, calm weather. Vine flowers pollinate themselves, so they need no insects. Each pollinated flower becomes a small, hard, green, sour berry. Poor fruit set gives coulure (flowers fail to set) or millerandage (uneven, small seedless berries).',
        'Veraison (Jul–Aug): berries soften and change colour; sugar starts to build.',
        'Ripening and harvest (Sep–Oct): berries swell with water and soften; sugar rises, acidity falls, colour, tannin and aromas mature. In the Southern Hemisphere everything is six months later.',
        'Aromas move with ripeness: green, herbaceous notes fade. White grapes go from green fruit to stone fruit to tropical fruit; black grapes from fresh to cooked fruit.',
        'Tannins in black skins ripen too. Picked unripe, they taste bitter and green, so growers wait for ripe tannins as well as sugar.',
      ],
      causes: [
        { factor: 'Cold or wet weather at flowering', effect: 'poor fruit set (coulure, millerandage)', result: 'smaller crops' },
        { factor: 'Ripening', effect: 'sugar up, acidity down, tannin and flavour mature', result: 'harvest date sets the balance of the wine' },
        { factor: 'Black grapes picked before the tannins ripen', effect: 'unripe tannin in the skins', result: 'bitter, astringent red' },
      ],
    },
    {
      heading: 'Climate types',
      points: [
        'Classified by the average temperature of the growing season: cool up to 16.5 °C, moderate 16.5–18.5 °C, warm 18.5–21 °C, hot above 21 °C.',
        'Continental: big difference between summer and winter, short summers, cold winters, spring frost risk (Burgundy, Champagne).',
        'Maritime: small difference between seasons thanks to the sea; mild, often rainy (Bordeaux).',
        'Mediterranean: warm, dry summers and mild, wet winters (southern France, much of the New World).',
        'Cool climates: lighter body, higher acidity, green and citrus fruit. Hot climates: riper fruit, more alcohol and body, softer acidity.',
      ],
      causes: [
        { factor: 'Cool climate', effect: 'slow ripening, acidity kept', result: 'lighter body, high acid, green and red fruit' },
        { factor: 'Hot climate', effect: 'fast ripening, acidity falls', result: 'full body, high alcohol, ripe black or tropical fruit' },
      ],
      links: ['region:fr-champagne', 'region:fr-bordeaux', 'region:fr-languedoc'],
    },
    {
      heading: 'What changes temperature',
      points: [
        'Latitude: most vineyards lie between 30° and 50°; nearer the poles grapes struggle to ripen.',
        'Altitude: about 0.6 °C cooler per 100 m; high vineyards keep acidity in hot countries (Mendoza, Salta).',
        'Slope and aspect: slopes facing the equator catch more sun; cold air drains down slopes, reducing frost.',
        'Water bodies: seas, lakes and rivers moderate temperatures and reflect light (Mosel, Finger Lakes). Water warms and cools more slowly than land, so in autumn a river keeps nearby vineyards warmer, lowers frost risk and stretches the ripening season.',
        'Ocean currents and fog: cold currents (Humboldt, Benguela, California) cool coastal areas, such as the Cape in South Africa; warm currents (the Gulf Stream) make northern Europe milder than its latitude. Fog sits at ground level and cools coastal California and Chile.',
        'Cooling air: onshore breezes from cold seas cool warm coasts; cold air sliding down from mountains at night cools vineyards that heat up by day.',
        'Clouds block sunlight, so photosynthesis and ripening slow; this tempers some warm Australian regions. Autumn river mists are what botrytis needs.',
        'Mountains shelter vineyards from rain, cloud and cold winds (a rain shadow): sunny summers, dry autumns and a long season, as in Alsace behind the Vosges.',
        'Soil: stones and dark soils store heat; wet clay soils stay cool.',
        'Diurnal range: cool nights keep acidity and aromas while warm days ripen sugar.',
      ],
      causes: [
        { factor: 'High altitude', effect: 'cooler, especially at night', result: 'fresh acidity in hot regions' },
        { factor: 'Cold ocean current and coastal fog', effect: 'cooler, slower ripening near the coast', result: 'cool-climate styles in warm countries' },
        { factor: 'Large diurnal range', effect: 'sugar builds by day, acid and aromas kept by night', result: 'ripe fruit with freshness' },
        { factor: 'Mountain rain shadow', effect: 'dry, sunny, long growing season', result: 'full ripeness far from the equator (Alsace)' },
        { factor: 'Cloud cover', effect: 'less sunlight, slower photosynthesis', result: 'slower ripening, fresher wines in warm regions' },
      ],
      links: ['region:ar-mendoza', 'region:de-mosel', 'region:cl-casablanca-valley', 'region:fr-alsace', 'region:za', 'region:us-california', 'topic:sweet-winemaking'],
    },
    {
      heading: 'Sunlight and water',
      points: [
        'More sunlight means more photosynthesis; slopes facing the equator, long summer days at high latitude and clear skies all help.',
        'The vine needs about 500–700 mm of water a year depending on heat, ideally in winter and spring.',
        'Too much water: vigour, dilution, rot. Too little: stress, stopped ripening, damaged vines.',
        'Where rain is low, irrigation (drip, sprinkler, flood) is used, often under controlled deficit to limit vigour. Water is getting scarcer and dearer, so most growers now use it sparingly.',
      ],
    },
    {
      heading: 'Weather hazards',
      points: [
        'Spring frost kills new shoots; prevented by wind machines, heaters, sprinklers (ice protects the buds) or late pruning.',
        'Winter freeze below about −20 °C can kill vines (Washington, Canada, New York).',
        'Hail tears leaves and berries and can wipe out a year’s crop; nets are used in Argentina.',
        'Rain at harvest swells berries and spreads rot.',
        'Drought and heat stress stop ripening; fire can taint grapes with smoke.',
        'Climate change: earlier harvests, higher alcohol, new regions (England) becoming viable. Weather is also more erratic, with more droughts, floods and other extremes; growers and wine bodies are both adapting and cutting their own emissions.',
        'Cool vintage: grapes struggle to ripen, acidity stays high, sugar low, signature aromas underdeveloped.',
        'Hot vintage: dried or cooked fruit aromas, sunburnt berries; heat with little rain can shut the vine down so grapes stop ripening.',
      ],
      causes: [
        { factor: 'Spring frost', effect: 'kills buds and young shoots', result: 'small or no crop' },
        { factor: 'Rain at harvest', effect: 'dilution and grey rot', result: 'lighter, lower-quality wines' },
        { factor: 'Cool vintage', effect: 'incomplete ripening', result: 'tart, lean wines with weak varietal aromas' },
        { factor: 'Hot, dry vintage', effect: 'water stress and sunburn', result: 'dried-fruit flavours, or grapes that stall before ripeness' },
      ],
      links: ['region:gb-england', 'region:ar-mendoza'],
    },
  ],
  verified: false,
} satisfies Topic;
