/// @desc Loads the font for right-to-left letters that are missing in the Minecraft font, and returns whether it exists.

function text_arabic_font_load()
{
	if (text_arabic_font_loaded)
		return (text_arabic_font != null)

	text_arabic_font_loaded = true

	var fn = environment_get_variable("WINDIR") + "/Fonts/tahoma.ttf";
	if (!file_exists_lib(fn))
		return false

	text_arabic_font = font_add_lib(fn, 48, false, false)
	text_arabic_font_no_aa = font_add_lib(fn, 48, false, false, false)
	if (text_arabic_font_no_aa = null)
		text_arabic_font = null

	return (text_arabic_font != null)
}
