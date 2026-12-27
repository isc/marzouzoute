// Tire un mot au hasard, sans répétition : un mot ne revient qu'une fois tous
// ceux de la liste passés, même d'un jour à l'autre (localStorage). On repart
// alors sans la moitié la plus récente. Un jeu à niveaux tient une liste par
// niveau.
//
//   drawWord("sutom", words)
//   drawWord("anagramme", words, "facile")
window.drawWord = function (game, words, level = "tous") {
  const key = `${game}-mots-tires`
  let drawnByLevel = {}
  try {
    drawnByLevel = JSON.parse(localStorage.getItem(key)) || {}
  } catch (e) {
    // navigation privée ou stockage abîmé : on repart de zéro
  }
  let drawn = (drawnByLevel[level] || []).filter((w) => words.includes(w))
  if (drawn.length >= words.length)
    drawn = drawn.slice(Math.ceil(drawn.length / 2))
  const fresh = words.filter((w) => !drawn.includes(w))
  const word = fresh[Math.floor(Math.random() * fresh.length)]
  drawnByLevel[level] = [...drawn, word]
  try {
    localStorage.setItem(key, JSON.stringify(drawnByLevel))
  } catch (e) {
    // navigation privée : le tirage reste au hasard
  }
  return word
}
