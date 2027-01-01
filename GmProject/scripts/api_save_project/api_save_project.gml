function api_save_project()
{
	action_toolbar_save()

	if (api_error_text != "")
		return null

	api_reply_start()
	json_save_var("file", json_string_encode(project_file))
}
