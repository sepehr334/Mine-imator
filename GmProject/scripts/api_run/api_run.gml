/// @desc Runs a single request and sends the answer.
/// @arg json

function api_run(json)
{
	var map, command, busy, undobefore, undosteps;
	command = ""
	api_running = true
	api_error_text = ""
	api_busy_text = ""
	api_reply_active = false
	undobefore = history_amount - history_pos

	map = json_load_from_string(json)
	if (!ds_map_valid(map))
		api_error("The request is not a JSON object")
	else
	{
		command = value_get_string(map[?"command"])
		busy = api_get_busy()

		// Available at any time
		if (command = "status")
			api_status(busy)
		else if (command = "cancel_render")
			api_cancel_render()

		// Available on the home screen
		else if (busy != "" && (busy != "home_screen" || (command != "new_project" && command != "open_project")))
		{
			api_busy_text = busy
			api_error("Mine-imator is busy: " + busy)
		}
		else if (command = "new_project")
			api_new_project(map)
		else if (command = "open_project")
			api_open_project(map)
		else if (command = "list_assets")
			api_list_assets(map)
		else if (command = "asset_info")
			api_asset_info(map)
		else if (command = "list_options")
			api_list_options(map)

		// Needs an open project
		else if (project_folder = "")
			api_error("No project is open")
		else
		{
			switch (command)
			{
				case "save_project":		api_save_project(); break
				case "project_settings":	api_project_settings(map); break
				case "scene":				api_scene(map); break
				case "get_object":			api_get_object(map); break
				case "create_object":		api_create_object(map); break
				case "update_object":		api_update_object(map); break
				case "remove_object":		api_remove_object(map); break
				case "set_keyframes":		api_set_keyframes(map); break
				case "remove_keyframes":	api_remove_keyframes(map); break
				case "environment":			api_environment(map); break
				case "view":				api_view(map); break
				case "timeline":			api_timeline(map); break
				case "import_asset":		api_import_asset(map); break
				case "set_options":		api_set_options(map); break
				case "render_preset":		api_render_preset(map); break
				case "duplicate_object":	api_duplicate_object(map); break
				case "set_path":			api_set_path(map); break
				case "add_modifier":		api_add_modifier(map); break
				case "load_keyframes":		api_load_keyframes(map); break
				case "walk":				api_walk(map); break
				case "edit_keyframes":		api_edit_keyframes(map); break
				case "particle_types":		api_particle_types(map); break
				case "marker":				api_marker(map); break
				case "get_settings":		api_get_settings(map); break
				case "undo":				api_undo(map, false); break
				case "redo":				api_undo(map, true); break
				case "render_image":		api_render(map, false); break
				case "render_movie":		api_render(map, true); break
				default:					api_error("Unknown command \"" + command + "\"")
			}
		}

		ds_map_destroy(map)
	}

	undosteps = max(0, (history_amount - history_pos) - undobefore)
	if (command = "redo")
		undosteps = 0

	// Discard an unfinished answer
	if (api_error_text != "" && api_reply_active)
	{
		buffer_delete(buffer_current)
		api_reply_active = false
	}

	if (!api_reply_active)
		api_reply_start()

	json_save_var_bool("ok", api_error_text = "")
	json_save_var("undo_steps", undosteps)

	if (api_error_text != "")
		json_save_var("error", json_string_encode(api_error_text))

	if (api_busy_text != "")
		json_save_var("busy", api_busy_text)

	json_save_object_done()
	buffer_resize(buffer_current, buffer_tell(buffer_current))
	api_response_send(buffer_current)
	buffer_delete(buffer_current)

	api_reply_active = false
	api_running = false
}
