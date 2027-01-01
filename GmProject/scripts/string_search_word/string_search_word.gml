/// @desc Returns whether one of the words of a text starts with the given word, with one wrong, missing, extra or swapped letter.
/// @arg text
/// @arg word

function string_search_word(text, word)
{
	var len = string_length(word);
	if (len < 4)
		return false

	while (text != "")
	{
		var entry, space, same;
		space = string_pos(" ", text)
		if (space > 0)
		{
			entry = string_copy(text, 1, space - 1)
			text = string_delete(text, 1, space)
		}
		else
		{
			entry = text
			text = ""
		}

		if (string_length(entry) < len - 1)
			continue

		same = 0
		while (same < len && string_char_at(word, same + 1) = string_char_at(entry, same + 1))
			same++

		// The first letter must be right
		if (same = 0)
			continue

		// Wrong letter
		if (string_copy(word, same + 2, len) = string_copy(entry, same + 2, len - same - 1))
			return true

		// Extra letter
		if (string_copy(word, same + 2, len) = string_copy(entry, same + 1, len - same - 1))
			return true

		// Missing letter
		if (string_copy(word, same + 1, len) = string_copy(entry, same + 2, len - same))
			return true

		// Swapped letters
		if (string_char_at(word, same + 1) = string_char_at(entry, same + 2) &&
			string_char_at(word, same + 2) = string_char_at(entry, same + 1) &&
			string_copy(word, same + 3, len) = string_copy(entry, same + 3, max(0, len - same - 2)))
			return true
	}

	return false
}
