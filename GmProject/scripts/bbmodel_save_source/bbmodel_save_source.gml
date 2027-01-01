/// @desc Saves the base64 text of an image to a file.
/// @arg source
/// @arg start
/// @arg filename

function bbmodel_save_source(source, start, fn)
{
	var bits, amount, len;
	bits = 0
	amount = 0
	len = string_length(source)
	buffer_current = buffer_create(8, buffer_grow, 1)

	for (var i = start; i <= len; i++)
	{
		var c, v;
		c = ord(string_char_at(source, i))
		v = -1

		if (c >= 65 && c <= 90)
			v = c - 65
		else if (c >= 97 && c <= 122)
			v = c - 71
		else if (c >= 48 && c <= 57)
			v = c + 4
		else if (c = 43)
			v = 62
		else if (c = 47)
			v = 63

		if (v < 0)
			continue

		bits = ((bits << 6) | v) & 16383
		amount += 6
		if (amount >= 8)
		{
			amount -= 8
			buffer_write_byte((bits >> amount) & 255)
		}
	}

	buffer_resize(buffer_current, max(1, buffer_tell(buffer_current)))
	buffer_save_lib(buffer_current, fn)
	buffer_delete(buffer_current)
}
