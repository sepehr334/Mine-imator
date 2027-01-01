/// @desc Adds the keyframes of a .miframes file to an object.
/// @arg map

function api_load_keyframes(map)
{
	var tl, fn;
	tl = api_find_timeline(map[?"id"])
	if (tl = null)
		return null

	fn = string_replace_all(value_get_string(map[?"path"]), "\\", "/")
	if (string_lower(filename_ext(fn)) != ".miframes" || !file_exists_lib(fn))
		return api_error("No .miframes file was found at this path")

	api_select(tl)
	timeline_insert_pos = max(0, round(value_get_real(map[?"frame"], timeline_marker)))
	action_tl_keyframes_load(fn)
	tl_update_length()
	tl_update_list()

	if (api_error_text != "")
		return null

	api_reply_start()
	api_write_timeline(tl, "object")
}
