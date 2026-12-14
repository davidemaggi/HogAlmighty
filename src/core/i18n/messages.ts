import type { Locale } from './locale';

/** English source strings. `{name}` placeholders are filled by the translator. */
const EN = {
  'app.tagline': 'Swine Intervention',
  'boot.loading': 'Summoning the swine…',
  'boot.failed': 'The physics engine failed to load.\nPlease reload the page.',
  'preload.loading': 'Loading art…',
  'preload.progress': 'Loading art… {pct}%',

  'menu.campaign': 'Campaign',
  'menu.endless': 'Endless Purgatory',
  'menu.endlessLocked': 'Survive the whole year to descend.',
  'menu.todayFeast': 'Today: {name}',
  'menu.todaySaint': "Today's saint: {name}",
  'menu.playToday': 'Play today (double blessings)',
  'menu.todayLocked': 'Reach this day in the calendar to earn its blessing.',

  'select.back': '← Menu',
  'select.world': 'World {world} · {season}',
  'select.pick': 'Pick a day. Each one belongs to its saint.',
  'select.boss': 'BOSS',
  'select.best': 'best {score}',
  'select.locked': '(locked: clear the days before it)',

  'game.loading': 'Consecrating the battlefield…',
  'game.failed': 'This level could not be prepared.\nPress Esc to go back.',
  'game.endlessTitle': 'Endless Purgatory · Circle {depth}',
  'game.endlessSubtitle': 'No saint will save you here.',
  'game.daySubtitle': '{date} · {season}',

  'hud.retry': 'Retry (R)',
  'hud.back': 'Back',
  'hud.pigsLeft': 'Pigs left: {count}',
  'hud.next': 'next: {pig}',
  'hud.ability': 'Tap / Space: unleash ability!',
  'hud.blessingScore': 'Score ×{multiplier} if you win',

  'blessing.feast': 'Today is {name}! The heavens are watching.',
  'blessing.saint': 'Today is the feast of {name}! Double blessings.',

  'results.win': 'HALLELUJAH!',
  'results.lose': 'SMITED',
  'results.score': 'Score {score}',
  'results.blessed': '({base} × blessing)',
  'results.newBest': 'NEW BEST',
  'results.next': 'Next: {date}',
  'results.retry': 'Retry',
  'results.calendar': 'Calendar',
  'results.descend': 'Descend deeper',
  'results.reached': 'Reached circle {depth}',
  'results.startOver': 'Start over',
  'results.menu': 'Menu',

  'pig.pig': 'Pig',
  'pig.hog': 'Hog',
  'pig.boar': 'Boar',

  'season.winter': 'Winter of Penance',
  'season.spring': 'Spring of Lent',
  'season.summer': 'Ordinary Summer',
  'season.autumn': 'Autumn of Souls',
  'season.advent': 'Advent',

  'feast.epiphany': 'Epiphany — The Three Kings',
  'feast.st-joseph': 'St. Joseph — The Carpenter',
  'feast.annunciation': 'Annunciation — The Angel',
  'feast.easter': 'Easter — The Risen One',
  'feast.pentecost': 'Pentecost — The Holy Spirit',
  'feast.assumption': 'Assumption — Mary',
  'feast.all-saints': 'All Saints — The Gauntlet',
  'feast.christmas': 'Christmas — Baby Jesus',
  'feast.judgment-night': 'St. Sylvester — Judgment Night',
} as const;

export type MessageKey = keyof typeof EN;
export type Messages = Readonly<Record<MessageKey, string>>;

const IT: Messages = {
  'app.tagline': 'Intervento Suino',
  'boot.loading': 'Evocazione dei maiali…',
  'boot.failed': 'Il motore fisico non si è caricato.\nRicarica la pagina.',
  'preload.loading': 'Caricamento grafica…',
  'preload.progress': 'Caricamento grafica… {pct}%',

  'menu.campaign': 'Campagna',
  'menu.endless': 'Purgatorio Infinito',
  'menu.endlessLocked': "Sopravvivi a tutto l'anno per scendere.",
  'menu.todayFeast': 'Oggi: {name}',
  'menu.todaySaint': 'Il santo di oggi: {name}',
  'menu.playToday': 'Gioca oggi (doppia benedizione)',
  'menu.todayLocked': 'Raggiungi questo giorno nel calendario per ricevere la sua benedizione.',

  'select.back': '← Menu',
  'select.world': 'Mondo {world} · {season}',
  'select.pick': 'Scegli un giorno. Ognuno appartiene al suo santo.',
  'select.boss': 'BOSS',
  'select.best': 'record {score}',
  'select.locked': '(bloccato: completa prima i giorni precedenti)',

  'game.loading': 'Consacrazione del campo di battaglia…',
  'game.failed': 'Impossibile preparare questo livello.\nPremi Esc per tornare indietro.',
  'game.endlessTitle': 'Purgatorio Infinito · Girone {depth}',
  'game.endlessSubtitle': 'Qui nessun santo ti salverà.',
  'game.daySubtitle': '{date} · {season}',

  'hud.retry': 'Riprova (R)',
  'hud.back': 'Indietro',
  'hud.pigsLeft': 'Maiali rimasti: {count}',
  'hud.next': 'prossimo: {pig}',
  'hud.ability': "Tocca / Spazio: scatena l'abilità!",
  'hud.blessingScore': 'Punteggio ×{multiplier} se vinci',

  'blessing.feast': 'Oggi è {name}! I cieli ti guardano.',
  'blessing.saint': 'Oggi si festeggia {name}! Doppia benedizione.',

  'results.win': 'ALLELUIA!',
  'results.lose': 'FULMINATO',
  'results.score': 'Punteggio {score}',
  'results.blessed': '({base} × benedizione)',
  'results.newBest': 'NUOVO RECORD',
  'results.next': 'Prossimo: {date}',
  'results.retry': 'Riprova',
  'results.calendar': 'Calendario',
  'results.descend': 'Scendi più in basso',
  'results.reached': 'Raggiunto il girone {depth}',
  'results.startOver': 'Ricomincia',
  'results.menu': 'Menu',

  'pig.pig': 'Maiale',
  'pig.hog': 'Porco',
  'pig.boar': 'Cinghiale',

  'season.winter': 'Inverno della Penitenza',
  'season.spring': 'Primavera di Quaresima',
  'season.summer': 'Estate Ordinaria',
  'season.autumn': 'Autunno delle Anime',
  'season.advent': 'Avvento',

  'feast.epiphany': 'Epifania — I Re Magi',
  'feast.st-joseph': 'San Giuseppe — Il Falegname',
  'feast.annunciation': "Annunciazione — L'Angelo",
  'feast.easter': 'Pasqua — Il Risorto',
  'feast.pentecost': 'Pentecoste — Lo Spirito Santo',
  'feast.assumption': 'Assunzione — Maria',
  'feast.all-saints': 'Tutti i Santi — La Sfida',
  'feast.christmas': 'Natale — Gesù Bambino',
  'feast.judgment-night': 'San Silvestro — La Notte del Giudizio',
};

export const MESSAGES: Readonly<Record<Locale, Messages>> = { en: EN, it: IT };

export const MONTH_NAMES: Readonly<Record<Locale, readonly string[]>> = {
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  it: [
    'gennaio',
    'febbraio',
    'marzo',
    'aprile',
    'maggio',
    'giugno',
    'luglio',
    'agosto',
    'settembre',
    'ottobre',
    'novembre',
    'dicembre',
  ],
};

/** Monday first. */
export const WEEKDAY_SHORT: Readonly<Record<Locale, readonly string[]>> = {
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  it: ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'],
};
