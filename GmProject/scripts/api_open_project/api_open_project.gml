/// @arg map

function api_open_project(map)
{
	var fn = value_get_string(map[?"path"]);

	if (!api_check_unsaved(map))
		return null

	if (string_lower(filename_ext(fn)) != ".miproject" || !file_exists_lib(fn))
		return api_error("No .miproject file was found at this path")

	if (!project_load(fn))
		return api_error("The project could not be opened")

	window_state = ""

	// Keep the loading popup open when resources are queued
	if (popup_current = popup_welcome || popup_current = popup_startup)
		popup_close()

	api_reply_start()
	json_save_var("file", json_string_encode(project_file))
}
