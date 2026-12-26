import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const INVENTORY = [
  { film_id: 'DLK-A-2019-ABO', title: 'Abominable', edition_notes: null },
  { film_id: 'DLK-A-2019-ALA', title: 'Aladdin', edition_notes: null },
  { film_id: 'DLK-AATC-2007', title: 'Alvin and the Chipmunks', edition_notes: null },
  { film_id: 'DLK-AATCC-2011', title: 'Alvin and the Chipmunks Chipwrecked', edition_notes: null },
  { film_id: 'DLK-AATCTS-2009', title: 'Alvin And The Chipmunks The Squeakquel', edition_notes: null },
  { film_id: 'DLK-A-1998', title: 'Antz', edition_notes: null },
  { film_id: 'DLK-AI-2001', title: 'Artificial Intelligence', edition_notes: null },
  { film_id: 'DLK-A-2009', title: 'Avatar', edition_notes: null },
  { film_id: 'DLK-AIW-2018', title: 'Avengers Infinity War', edition_notes: null },
  { film_id: 'DLK-BDO-1994', title: 'Babys Day Out', edition_notes: null },
  { film_id: 'DLK-BM-2007', title: 'Bee Movie', edition_notes: null },
  { film_id: 'DLK-BH6-2014', title: 'Big Hero 6', edition_notes: null },
  { film_id: 'DLK-BTSD-2012', title: 'Big Top Scooby Doo', edition_notes: null },
  { film_id: 'DLK-B-2008', title: 'Bolt', edition_notes: null },
  { film_id: 'DLK-B-2012', title: 'Brave', edition_notes: null },
  { film_id: 'DLK-BTT-2007', title: 'Bridge to Terabithia', edition_notes: null },
  { film_id: 'DLK-C-2006', title: 'Cars', edition_notes: null },
  { film_id: 'DLK-C2-2011', title: 'Cars 2', edition_notes: null },
  { film_id: 'DLK-C3-2017', title: 'Cars 3', edition_notes: null },
  { film_id: 'DLK-CAD-2001', title: 'Cats And Dogs', edition_notes: null },
  { film_id: 'DLK-CDTROKG-2010', title: 'Cats Dogs The Revenge Of Kitty Galore', edition_notes: null },
  { film_id: 'DLK-CATCF-2005', title: 'Charlie and the Chocolate Factory', edition_notes: null },
  { film_id: 'DLK-CR-2000', title: 'Chicken Run', edition_notes: null },
  { film_id: 'DLK-CRDOTN-2023', title: 'Chicken Run Dawn of the Nugget', edition_notes: null },
  { film_id: 'DLK-C-2017', title: 'Coco', edition_notes: null },
  { film_id: 'DLK-DTM-1993', title: 'Dennis the Menace', edition_notes: null },
  { film_id: 'DLK-DTMSA-1998', title: 'Dennis The Menace Strikes Again', edition_notes: null },
  { film_id: 'DLK-DM-2010', title: 'Despicable Me', edition_notes: null },
  { film_id: 'DLK-DM2-2013', title: 'Despicable Me 2', edition_notes: null },
  { film_id: 'DLK-DM4-2024', title: 'Despicable Me 4', edition_notes: null },
  { film_id: 'DLK-DOAWK-2010', title: 'Diary of a Wimpy Kid', edition_notes: null },
  { film_id: 'DLK-DOAWKDD-2012', title: 'Diary of a Wimpy Kid Dog Days', edition_notes: null },
  { film_id: 'DLK-DOAWKRR-2011', title: 'Diary Of A Wimpy Kid Rodrick Rules', edition_notes: null },
  { film_id: 'DLK-DOAWKTLH-2017', title: 'Diary Of A Wimpy Kid The Long Haul', edition_notes: null },
  { film_id: 'DLK-DATLCOG-2019', title: 'Dora and the Lost City of Gold', edition_notes: null },
  { film_id: 'DLK-DD-1998', title: 'Dr Dolittle', edition_notes: '1998' },
  { film_id: 'DLK-DD-2001', title: 'Dr Dolittle', edition_notes: '2001' },
  { film_id: 'DLK-DD-2006', title: 'Dr Dolittle', edition_notes: '2006' },
  { film_id: 'DLK-DDMDM-2009', title: 'Dr Dolittle Million Dollar Mutts', edition_notes: null },
  { film_id: 'DLK-DDTTTC-2008', title: 'Dr Dolittle Tail to The Chief', edition_notes: null },
  { film_id: 'DLK-E-2013', title: 'Epic', edition_notes: null },
  { film_id: 'DLK-E-2020', title: 'Extraction', edition_notes: null },
  { film_id: 'DLK-FF9-2021', title: 'Fast & Furious 9', edition_notes: null },
  { film_id: 'DLK-F-2024', title: 'Flow', edition_notes: null },
  { film_id: 'DLK-F-2013', title: 'Frozen', edition_notes: null },
  { film_id: 'DLK-FI-2019', title: 'Frozen II', edition_notes: null },
  { film_id: 'DLK-G-2004', title: 'Garfield', edition_notes: null },
  { film_id: 'DLK-GATOTK-2006', title: 'Garfield A Tail of Two Kitties', edition_notes: null },
  { film_id: 'DLK-GGR-2007', title: 'Garfield Get Real', edition_notes: null },
  { film_id: 'DLK-HPATCOS-2002', title: 'Harry Potter and the Chamber of Secrets', edition_notes: null },
  { film_id: 'DLK-HPATDHP1-2010', title: 'Harry Potter and the Deathly Hallows Part 1', edition_notes: null },
  { film_id: 'DLK-HPATDHP2-2011', title: 'Harry Potter and the Deathly Hallows Part 2', edition_notes: null },
  { film_id: 'DLK-HPATGOF-2005', title: 'Harry Potter and the Goblet of Fire', edition_notes: null },
  { film_id: 'DLK-HPATHBP-2009', title: 'Harry Potter And The Half-Blood Prince', edition_notes: null },
  { film_id: 'DLK-HPATOOTP-2007', title: 'Harry Potter and the Order of the Phoenix', edition_notes: null },
  { film_id: 'DLK-HPATPOA-2004', title: 'Harry Potter and the Prisoner of Azkaban', edition_notes: null },
  { film_id: 'DLK-HPATSS-2001', title: "Harry Potter and the Sorcerer's Stone", edition_notes: null },
  { film_id: 'DLK-H-2015-HEI', title: 'Heidi', edition_notes: null },
  { film_id: 'DLK-H-2015-HOM', title: 'Home', edition_notes: null },
  { film_id: 'DLK-HA-1990', title: 'Home Alone', edition_notes: null },
  { film_id: 'DLK-HA2LINY-1992', title: 'Home Alone 2 Lost in New York', edition_notes: null },
  { film_id: 'DLK-H-2011', title: 'Hop', edition_notes: null },
  { film_id: 'DLK-H-2026', title: 'Hoppers', edition_notes: null },
  { film_id: 'DLK-HHAW-2008', title: 'Horton Hears A Who', edition_notes: null },
  { film_id: 'DLK-HT-2012', title: 'Hotel Transylvania', edition_notes: null },
  { film_id: 'DLK-HT3SV-2018', title: 'Hotel Transylvania 3 Summer Vacation', edition_notes: null },
  { film_id: 'DLK-HTT-2022', title: 'Hotel Transylvania Transformania', edition_notes: null },
  { film_id: 'DLK-HTTYD-2010', title: 'How To Train Your Dragon', edition_notes: '2010' },
  { film_id: 'DLK-HTTYD-2014', title: 'How to Train Your Dragon', edition_notes: '2014' },
  { film_id: 'DLK-HTTYDTHW-2019', title: 'How To Train Your Dragon The Hidden World', edition_notes: null },
  { film_id: 'DLK-IA-2002', title: 'Ice Age', edition_notes: null },
  { film_id: 'DLK-IACC-2016', title: 'Ice Age Collision Course', edition_notes: null },
  { film_id: 'DLK-IACD-2012', title: 'Ice Age Continental Drift', edition_notes: null },
  { film_id: 'DLK-IADOTD-2009', title: 'Ice Age Dawn of the Dinosaurs', edition_notes: null },
  { film_id: 'DLK-IATM-2006', title: 'Ice Age The Meltdown', edition_notes: null },
  { film_id: 'DLK-I-2014', title: 'Interstellar', edition_notes: null },
  { film_id: 'DLK-JTGS-2013', title: 'Jack the Giant Slayer', edition_notes: null },
  { film_id: 'DLK-JNBG-2001', title: 'Jimmy Neutron Boy Genius', edition_notes: null },
  { film_id: 'DLK-J2TMI-2012', title: 'Journey 2 The Mysterious Island', edition_notes: null },
  { film_id: 'DLK-JTTCOTE-2008', title: 'Journey To The Center Of The Earth', edition_notes: null },
  { film_id: 'DLK-JTNL-2019', title: 'Jumanji The Next Level', edition_notes: null },
  { film_id: 'DLK-KFP-2008', title: 'Kung Fu Panda', edition_notes: null },
  { film_id: 'DLK-KFP2-2011', title: 'Kung Fu Panda 2', edition_notes: null },
  { film_id: 'DLK-KFP3-2016-V1', title: 'Kung Fu Panda 3', edition_notes: 'Other version; channel unverified' },
  { film_id: 'DLK-KFP3-2016-SIRASA', title: 'Kung Fu Panda 3', edition_notes: 'Sirasa TV (folder label)' },
  { film_id: 'DLK-KFP4-2024', title: 'Kung Fu Panda 4', edition_notes: null },
  { film_id: 'DLK-L-2023', title: 'Leo', edition_notes: null },
  { film_id: 'DLK-LOP-2012', title: 'Life of Pi', edition_notes: null },
  { film_id: 'DLK-L-2021', title: 'Luca', edition_notes: null },
  { film_id: 'DLK-L-2022', title: 'Luck', edition_notes: null },
  { film_id: 'DLK-M-2005', title: 'Madagascar', edition_notes: null },
  { film_id: 'DLK-M3EMW-2012', title: 'Madagascar 3 Europes Most Wanted', edition_notes: null },
  { film_id: 'DLK-ME2A-2008', title: 'Madagascar Escape 2 Africa', edition_notes: null },
  { film_id: 'DLK-M-2010', title: 'Megamind', edition_notes: null },
  { film_id: 'DLK-M-2015', title: 'Minions', edition_notes: null },
  { film_id: 'DLK-MTROG-2022', title: 'Minions The Rise of Gru', edition_notes: null },
  { film_id: 'DLK-MLACNTM-2023', title: 'Miraculous Ladybug and Cat Noir The Movie', edition_notes: null },
  { film_id: 'DLK-M-2016', title: 'Moana', edition_notes: null },
  { film_id: 'DLK-M-1997', title: 'Mousehunt', edition_notes: null },
  { film_id: 'DLK-MPAS-2014', title: 'Mr Peabody and Sherman', edition_notes: null },
  { film_id: 'DLK-NZ-2019', title: 'Ne Zha', edition_notes: null },
  { film_id: 'DLK-O-2020', title: 'Onward', edition_notes: null },
  { film_id: 'DLK-POM-2014', title: 'Penguins of Madagascar', edition_notes: null },
  { film_id: 'DLK-PD-2016', title: "Pete's Dragon", edition_notes: null },
  { film_id: 'DLK-PR-2018', title: 'Peter Rabbit', edition_notes: null },
  { film_id: 'DLK-PR2TR-2021', title: 'Peter Rabbit 2 The Runaway', edition_notes: null },
  { film_id: 'DLK-P-2014', title: 'PK', edition_notes: null },
  { film_id: 'DLK-PIB-2011', title: 'Puss in Boots', edition_notes: null },
  { film_id: 'DLK-PIBTLW-2022', title: 'Puss In Boots The Last Wish', edition_notes: null },
  { film_id: 'DLK-RROAL-2026', title: 'Ramayana Rise Of A Legend', edition_notes: null },
  { film_id: 'DLK-R-2011-RAN', title: 'Rango', edition_notes: null },
  { film_id: 'DLK-R-2007', title: 'Ratatouille', edition_notes: null },
  { film_id: 'DLK-RATLD-2021', title: 'Raya and the Last Dragon', edition_notes: null },
  { film_id: 'DLK-R-2011-RIO', title: 'Rio', edition_notes: null },
  { film_id: 'DLK-R2-2014', title: 'Rio 2', edition_notes: null },
  { film_id: 'DLK-R-2005', title: 'Robots', edition_notes: null },
  { film_id: 'DLK-SD2MU-2004', title: 'Scooby Doo 2 Monsters Unleashed', edition_notes: null },
  { film_id: 'DLK-SDTM-2002', title: 'Scooby Doo The Movie', edition_notes: null },
  { film_id: 'DLK-SDOZI-1998', title: 'Scooby-Doo On Zombie Island', edition_notes: null },
  { film_id: 'DLK-SHAGOS-2011', title: 'Sherlock Holmes A Game of Shadows', edition_notes: null },
  { film_id: 'DLK-SH-2009', title: 'Sherlock Holms', edition_notes: null },
  { film_id: 'DLK-S-2001', title: 'Shrek', edition_notes: null },
  { film_id: 'DLK-S2-2004', title: 'Shrek 2', edition_notes: null },
  { film_id: 'DLK-STT-2007', title: 'Shrek The Third', edition_notes: null },
  { film_id: 'DLK-SLOTSS-2003', title: 'Sinbad Legend of the Seven Seas', edition_notes: null },
  { film_id: 'DLK-STLV-2017', title: 'Smurfs The Lost Village', edition_notes: null },
  { film_id: 'DLK-SOTM-2005', title: 'Son of the Mask', edition_notes: null },
  { film_id: 'DLK-STH-2020', title: 'Sonic the Hedgehog', edition_notes: null },
  { film_id: 'DLK-STH2-2022', title: 'Sonic The Hedgehog 2', edition_notes: null },
  { film_id: 'DLK-S-2020', title: 'Soul', edition_notes: null },
  { film_id: 'DLK-SMBND-2026', title: 'Spider Man Brand New Day', edition_notes: null },
  { film_id: 'DLK-SMATSV-2023', title: 'Spider-Man Across The Spider-Verse', edition_notes: null },
  { film_id: 'DLK-SMITSV-2018', title: 'Spider-Man Into The Spider-Verse', edition_notes: null },
  { film_id: 'DLK-SK-2001', title: 'Spy Kids', edition_notes: null },
  { film_id: 'DLK-SK2IOLD-2002', title: 'Spy Kids 2 Island of Lost Dreams', edition_notes: null },
  { film_id: 'DLK-SK3GO-2003', title: 'Spy Kids 3 Game Over', edition_notes: null },
  { film_id: 'DLK-S-2026', title: 'Swapped', edition_notes: null },
  { film_id: 'DLK-T-2010', title: 'Tangled', edition_notes: null },
  { film_id: 'DLK-TAOT-2011', title: 'The Adventures of Tintin', edition_notes: null },
  { film_id: 'DLK-TBG-2022', title: 'The Bad Guys', edition_notes: null },
  { film_id: 'DLK-TBG2-2025', title: 'The Bad Guys 2', edition_notes: null },
  { film_id: 'DLK-TBB-2017', title: 'The Boss Baby', edition_notes: null },
  { film_id: 'DLK-TBBFB-2021', title: 'The Boss Baby Family Business', edition_notes: null },
  { film_id: 'DLK-TC-2013', title: 'The Croods', edition_notes: null },
  { film_id: 'DLK-TCANA-2020', title: 'The Croods A New Age', edition_notes: null },
  { film_id: 'DLK-TGM-2024', title: 'The Garfield Movie', edition_notes: null },
  { film_id: 'DLK-TKOK-2025', title: 'The King Of Kings', edition_notes: null },
  { film_id: 'DLK-TLA-2010', title: 'The Last Airbender', edition_notes: null },
  { film_id: 'DLK-TLK-2019', title: 'The Lion King', edition_notes: null },
  { film_id: 'DLK-TLOTRTFOTR-2001', title: 'The Lord of the Rings The Fellowship of the Rings', edition_notes: null },
  { film_id: 'DLK-TLOTRTROTK-2003', title: 'The Lord of the Rings The Return of the King', edition_notes: null },
  { film_id: 'DLK-TLOTRTTT-2002', title: 'The Lord of the Rings The Two Towers', edition_notes: null },
  { film_id: 'DLK-TP-2005', title: 'The Plane', edition_notes: null },
  { film_id: 'DLK-TSB-2022', title: 'The Sea Beast', edition_notes: null },
  { film_id: 'DLK-TSLOP-2016', title: 'The Secret Life Of Pets', edition_notes: null },
  { film_id: 'DLK-TS-2011', title: 'The Smurfs', edition_notes: null },
  { film_id: 'DLK-TS2-2013', title: 'The Smurfs 2', edition_notes: null },
  { film_id: 'DLK-TSMSOOW-2015', title: 'The SpongeBob Movie Sponge Out of Water', edition_notes: null },
  { film_id: 'DLK-TWH-2007', title: 'The Water Horse', edition_notes: null },
  { film_id: 'DLK-TWR-2024', title: 'The Wild Robot', edition_notes: null },
  { film_id: 'DLK-T-1997', title: 'Titanic', edition_notes: null },
  { film_id: 'DLK-T-2013', title: 'Turbo', edition_notes: null },
  { film_id: 'DLK-W-2026', title: 'WildWood', edition_notes: null },
  { film_id: 'DLK-YB-2010', title: 'Yogi Bear', edition_notes: null },
  { film_id: 'DLK-Z-2016', title: 'Zootopia', edition_notes: null },
  { film_id: 'DLK-Z2-2025', title: 'Zootopia 2', edition_notes: null },
];

function norm(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

async function run() {
  const { data: movies, error: moviesErr } = await supabase
    .from('movies')
    .select('id, title, poster_url, release_year');

  if (moviesErr) {
    console.error('Failed to fetch movies:', moviesErr.message);
    process.exit(1);
  }

  const byNormTitle = new Map();
  for (const m of movies || []) {
    const key = norm(m.title);
    if (!byNormTitle.has(key)) byNormTitle.set(key, []);
    byNormTitle.get(key).push(m);
  }

  const rows = INVENTORY.map((item) => {
    const key = norm(item.title);
    const candidates = byNormTitle.get(key) || [];
    let matched = candidates[0] || null;
    if (candidates.length > 1 && item.edition_notes) {
      const yr = parseInt(item.edition_notes, 10);
      const yrMatch = candidates.find((c) => c.release_year === yr);
      if (yrMatch) matched = yrMatch;
    }

    return {
      film_id: item.film_id,
      title: item.title,
      type: 'movie',
      edition_notes: item.edition_notes,
      poster_url: matched?.poster_url || null,
      movie_id: matched?.id || null,
      is_active: true,
    };
  });

  const { error: upsertErr } = await supabase
    .from('download_inventory')
    .upsert(rows, { onConflict: 'film_id', ignoreDuplicates: false });

  if (upsertErr) {
    console.error('Upsert failed:', upsertErr.message);
    process.exit(1);
  }

  console.log(`Seeded ${rows.length} download inventory items.`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
