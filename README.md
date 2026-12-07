# Paroline

Parole italiane di cinque lettere, per la classe. Stesso meccanismo di un gioco di tentativi, con un aspetto e un nome suoi: costa amalfitana, non una copia di Wordle.

Si gioca su GitHub Pages: [appuccinohub.github.io/wordle-italiano](https://appuccinohub.github.io/wordle-italiano/).

The site files are the root of `main`. In the repo settings, set Pages to deploy from branch `main` and folder `/` (root). The token used here cannot change that setting.

Livelli: 1 Facile, 2, 3, 4, AP. Parola del giorno (stessa per tutta la classe, fuso di New York) e pratica libera. Le statistiche restano nel browser.

## Allowed guesses

`js/guesses.txt`, together with every level’s answer words, is the list used to accept guesses at all levels. It is loaded after the page, not in the first download. A guess is judged only after that list has arrived.

The list is derived from the Italian Hunspell dictionary **Estensione linguistica italiana** version 5.1.0, the dictionary shipped with LibreOffice and in Debian as `hunspell-it` (upstream [LibreItalia](https://libreitalia.org)).

Copyright (C) 2001–2002 Gianluca Turconi; 2002–2007 Davide Prina; 2010–2015 Andrea Pescetti; 2020 LibreItalia — Marina Latini; and the other contributors named in that dictionary.

License: **GNU GPL version 3** ([gpl-3.0](https://www.gnu.org/licenses/gpl-3.0.html)). See also `js/guesses.NOTICE`.

Only forms that are exactly five letters after folding accents (è → e, à → a, and so on) are kept. Capitalized proper nouns were dropped, and a short blocklist removed vulgar words for classroom use.
