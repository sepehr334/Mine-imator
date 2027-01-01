/// @arg busy

function api_status(busy)
{
	api_reply_start()
	json_save_var("version", mineimator_version)
	json_save_var("state", busy = "" ? "ready" : busy)
	json_save_var_bool("trial", trial_version)

	if (window_state = "load_assets" || window_state = "new_assets")
		return 0

	json_save_var_bool("project_open", project_folder != "")

	if (project_folder != "")
	{
		json_save_object_start("project")
			json_save_var("name", json_string_encode(project_name))
			json_save_var("file", json_string_encode(project_file))
			json_save_var_bool("unsaved_changes", project_changed)
			json_save_var("width", project_video_width)
			json_save_var("height", project_video_height)
			json_save_var("tempo", project_tempo)
			json_save_var("length", timeline_length)
			json_save_var("frame", timeline_marker)
			json_save_var_bool("playing", timeline_playing)
			json_save_var("environment", env_dimension)
			if (timeline_camera != null)
				json_save_var("active_camera", timeline_camera.save_id)
		json_save_object_done()
	}

	if (api_render_file != "")
	{
		json_save_object_start("render")
			json_save_var("file", json_string_encode(api_render_file))
			json_save_var_bool("finished", window_state != "export_movie" && window_state != "export_image")
			json_save_var("frames_done", exportmovie_frame)
			json_save_var("samples_done", export_sample)
		json_save_object_done()
	}
}
