/// @desc Runs at most one API request per step, so every change is animated and drawn before the next one.

function api_update()
{
	if (!api_enabled)
		return 0

	// Restore the project settings changed by a finished render
	if (api_render_active && window_state != "export_image" && window_state != "export_movie")
	{
		project_video_width = api_render_width
		project_video_height = api_render_height
		timeline_region_start = api_render_region_start
		timeline_region_end = api_render_region_end
		api_render_active = false
	}

	// Wait for a closing popup
	if (window_state = "" && popup_ani_type = "hide")
		return 0

	var request = api_request_next();
	if (request != "")
		api_run(request)
}
