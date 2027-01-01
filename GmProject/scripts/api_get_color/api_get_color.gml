/// @desc Reads a color such as #FF8800 or the name of a dye.
/// @arg value
/// @arg label

function api_get_color(val, label)
{
	if (is_string(val))
	{
		var dye = minecraft_swatch_dyes.map[?string_lower(val)];
		if (!is_undefined(dye))
			return dye

		if (string_length(string_replace(val, "#", "")) = 6)
			return hex_to_color(val)
	}

	api_error(label + " must be a dye such as light_blue, or a color such as #FF8800")
	return c_white
}
