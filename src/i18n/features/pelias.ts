/** Translations contributed by the feature; merged only into profiles that enable it. */
export default {
  en: {
    pelias: {
      title: 'Import Pelias results',
      description: 'Import practical shooting results from Pelias.',
      permission_denied:
        'Sign in and enable edit mode to import results, and ensure you can edit the event.',
      loading: 'Loading Pelias data',
      load_error: 'Could not load Pelias data or competition levels.',
      year: 'Year',
      load: 'Load competitions',
      competitions: 'Pelias competition',
      select: 'Select',
      no_competitions: 'No competitions found.',
      no_divisions: 'No divisions found.',
      division: 'Division',
      level: 'Kiti competition level',
      creation_notice:
        'Without preview, preparing may create a Kiti event and competition immediately. Preview requires both to already exist.',
      preview_requires_existing:
        'Preview requires an existing matching event and competition; no changes were made.',
      prepare: 'Prepare result import',
      no_scores: 'No results found for this division.',
      type_ambiguous: 'The competition type could not be matched uniquely.',
      event_ambiguous: 'More than one matching event was found.',
      organization_ambiguous: 'The organizing club could not be matched uniquely.',
      competition_ambiguous: 'More than one competition has the matching type.',
      level_mismatch:
        'The existing competition has a different level. Select its level and try again.',
      prepare_error:
        'Could not prepare the import. An event or competition may already have been created; retrying will check for existing matches.',
    },
  },
  fi: {
    pelias: {
      title: 'Tuo tuloksia Peliasista',
      description: 'Tuo practical-ammunnan tuloksia Peliasista.',
      permission_denied:
        'Kirjaudu sisään ja ota muokkaustila käyttöön. Tarvitset myös tapahtuman muokkausoikeuden.',
      loading: 'Ladataan Peliasin tietoja',
      load_error: 'Peliasin tietojen tai kilpailutasojen lataus epäonnistui.',
      year: 'Vuosi',
      load: 'Hae kilpailut',
      competitions: 'Pelias-kilpailu',
      select: 'Valitse',
      no_competitions: 'Kilpailuja ei löytynyt.',
      no_divisions: 'Divisioonia ei löytynyt.',
      division: 'Divisioona',
      level: 'Kitin kilpailutaso',
      creation_notice:
        'Ilman esikatselua valmistelu voi luoda Kitiin tapahtuman ja kilpailun heti. Esikatselu edellyttää, että molemmat ovat jo olemassa.',
      preview_requires_existing:
        'Esikatselu edellyttää olemassa olevaa tapahtumaa ja kilpailua; muutoksia ei tehty.',
      prepare: 'Valmistele tulosten tuonti',
      no_scores: 'Divisioonasta ei löytynyt tuloksia.',
      type_ambiguous: 'Kilpailutyypille ei löytynyt yksiselitteistä vastinetta.',
      event_ambiguous: 'Useampi tapahtuma vastaa hakua.',
      organization_ambiguous: 'Järjestävää seuraa ei voitu tunnistaa yksiselitteisesti.',
      competition_ambiguous: 'Useampi kilpailu vastaa kilpailutyyppiä.',
      level_mismatch:
        'Olemassa olevalla kilpailulla on eri taso. Valitse sen taso ja yritä uudelleen.',
      prepare_error:
        'Tuonnin valmistelu epäonnistui. Tapahtuma tai kilpailu on voitu jo luoda; uusi yritys tarkistaa olemassa olevat vastineet.',
    },
  },
}
