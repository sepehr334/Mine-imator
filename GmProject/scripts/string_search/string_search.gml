/// @desc Returns whether a name matches what was typed. Words can be in any order and one typing mistake in a word is allowed.
/// @arg name
/// @arg search

function string_search(name, search)
{
	var text, typed;
	text = string_lower(name)
	typed = string_lower(search)
	if (string_contains(text, typed))
		return true

	text = string_replace_all(string_replace_all(text, "_", " "), "/", " ")
	typed = string_replace_all(typed, "_", " ")

	while (typed != "")
	{
		var word, space;
		space = string_pos(" ", typed)
		if (space > 0)
		{
			word = string_copy(typed, 1, space - 1)
			typed = string_delete(typed, 1, space)
		}
		else
		{
			word = typed
			typed = ""
		}

		if (word != "" && !string_contains(text, word) && !string_search_word(text, word))
			return false
	}

	return true
}
