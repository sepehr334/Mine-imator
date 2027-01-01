function api_cancel_render()
{
	if (window_state = "export_movie")
		export_done_movie()
	else if (window_state = "export_image")
		export_done_image()
	else
		api_error("Nothing is being rendered")
}
