// anagrammes.txt : les mots du dictionnaire faits des mêmes lettres qu'un mot du jeu
// Anagramme (« niche » pour « chien »), que le jeu accepte aussi. Une petite liste, pour
// ne pas charger les 5 Mo de dictionnaire.txt. À refaire quand mots-enfants.txt,
// dictionnaire.txt ou gros-mots.js change, puis relancer outils/explications.py :
//     node outils/anagrammes.js

const fs = require("fs")
const path = require("path")

const RACINE = path.join(__dirname, "..")
globalThis.window = {}
require("../gros-mots.js")

const lire = (nom) => fs.readFileSync(path.join(RACINE, nom), "utf8").split("\n")

// Pas des gros mots, mais déplacés en lettres d'or dans un jeu d'enfants : « violé » pour
// « voile », « négrier » pour « grenier ». Le jeu les refuse.
const DEPLACES = new Set(["CAFRE", "CASTRIONS", "CHIMEES", "LOUFE", "NEGRIER", "PICOLE", "VIOLE"])

// Comme normalize() dans anagramme.html.
const normalise = (mot) => mot.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase()
const lettres = (mot) => [...mot].sort().join("")

// Les mots que le jeu peut tirer : 4 à 9 lettres, comme dans anagramme.html.
const duJeu = lire("mots-enfants.txt")
  .map((m) => m.trim())
  .filter((m) => m.length >= 4 && m.length <= 9 && !m.includes(" "))
  .map(normalise)
const parLettres = new Map()
for (const mot of duJeu) {
  const cle = lettres(mot)
  parLettres.set(cle, (parLettres.get(cle) || new Set()).add(mot))
}

const trouves = new Set()
for (const ligne of lire("dictionnaire.txt")) {
  if (!ligne || ligne.startsWith("#")) continue
  const mot = normalise(ligne)
  const freres = parLettres.get(lettres(mot))
  // Utile seulement s'il diffère d'un des mots du jeu qui ont ces lettres.
  const autre = freres && (freres.size > 1 || !freres.has(mot))
  if (autre && !window.SWEAR_WORD.test(mot) && !DEPLACES.has(mot)) trouves.add(mot)
}

const entete = [
  "# Anagrammes des mots de mots-enfants.txt, tirées de dictionnaire.txt (lexique de Grammalecte).",
  "# Licence : Mozilla Public License 2.0, http://mozilla.org/MPL/2.0/",
  "# Fabriqué par outils/anagrammes.js : ne pas modifier à la main.",
]
const sortie = [...entete, ...[...trouves].sort(), ""].join("\n")
fs.writeFileSync(path.join(RACINE, "anagrammes.txt"), sortie)
console.log(`anagrammes.txt : ${trouves.size} mots, ${Math.round(sortie.length / 1024)} Ko`)
