/// @arg map

function api_new_project(map)
{
	var projectname, folder;
	projectname = value_get_string(map[?"name"])
	folder = filename_get_valid(projectname)

	if (folder = "" || string_replace_all(folder, ".", "") = "")
		return api_error("The project needs a name")

	if (!api_check_unsaved(map))
		return null

	if (directory_exists_lib(setting_project_folder + folder))
		return api_error("A project folder with this name already exists")

	popup_new_project.tbx_name.text = projectname
	popup_new_project.tbx_author.text = ""
	popup_new_project.tbx_description.text = ""
	popup_new_project.folder = folder
	popup_switch_to = null
	window_state = ""
	project_create()

	if (api_error_text != "")
		return null

	api_reply_start()
	json_save_var("file", json_string_encode(project_file))
}
