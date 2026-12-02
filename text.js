window.ACM = window.ACM || {};

/**
 * ACM.Text: small grammar helpers for putting names and titles into sentences.
 *   bare("The Jam Cabinet")  -> "Jam Cabinet"           (drops a leading the / a / an)
 *   the("The Jam Cabinet")   -> "the Jam Cabinet"
 *   my("The Jam Cabinet")    -> "my Jam Cabinet"        (any possessive: my, your, that...)
 *   a("18V Cordless Drill")  -> "an 18V Cordless Drill"
 *   a("Planer")              -> "a Planer"
 * A title that already names its owner ("Grandmother's Jam Cabinet", "Mrs. Gable's Apple Pie") keeps it and
 * gets no extra word: the("Mrs. Gable's Apple Pie") -> "Mrs. Gable's Apple Pie".
 */
ACM.Text = (function () {
  const bare = (s) => String(s == null ? "" : s).replace(/^\s*(the|a|an)\s+/i, "");
  // "Grandmother's Jam Cabinet", "Mrs. Gable's Apple Pie": the owner is already in the name
  const OWNERS = /^(Grandmother|Grandfather|Grandma|Grandpa|Nell|Mrs\. Gable|Clara|Seymour|Routledge|Mateo|(Ranger )?MacLeod|(Dr\. )?Alverez|(Captain )?Doucet)'s\s/;
  const owned = (s) => OWNERS.test(bare(s));
  // "Picture Frames", "Salad Bowls", "Pantry Doors" are plural ("Puzzle & Toy Set", "Glass" are not)
  const plural = (s) => { const w = bare(s).trim().split(/\s+/).pop() || ""; return /[^su]s$/i.test(w) && !/^(glass|class|bus|lens|series|news)$/i.test(w); };
  const isAre = (s) => (plural(s) ? "are" : "is");
  const det = (word) => (s) => (owned(s) ? bare(s) : (word === "that" && plural(s) ? "those" : word) + " " + bare(s));
  function a(s) {
    const b = bare(s);
    if (owned(s)) return b;
    if (plural(s)) return "the " + b;                    // "you delivered the Picture Frames", never "a ... Frames"
    // "an" before a vowel sound: vowels, and numbers read aloud starting with a vowel (8, 11, 18, 80...)
    const an = /^[aeiou]/i.test(b) && !/^(uni|use|eu|one)/i.test(b) || /^(8|11|18)(\D|$)/.test(b) || /^8\d/.test(b);
    return (an ? "an " : "a ") + b;
  }
  return { bare, owned, plural, isAre, a, the: det("the"), my: det("my"), your: det("your"), that: det("that") };
})();
