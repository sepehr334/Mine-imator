/// @desc Starts rendering to a file. The progress is part of the status.
/// @arg map
/// @arg movie

function api_render(map, movie)
{
	var fn, ext, renderer, width, height, camname, cam;
	fn = string_replace_all(value_get_string(map[?"path"]), "\\", "/")
	ext = string_lower(filename_ext(fn))

	if (string_char_at(fn, 2) != ":" && string_char_at(fn, 1) != "/")
		return api_error("The path of the file must be absolute")

	if (ext != ".png" && (!movie || (ext != ".mp4" && ext != ".mov" && ext != ".wmv")))
		return api_error(movie ? "The file must end with .mp4, .mov, .wmv or .png" : "The file must end with .png")

	if ((file_exists_lib(fn) || (movie && ext = ".png" && file_exists_lib(filename_new_ext(fn, "") + "_1.png"))) && !value_get_real(map[?"overwrite"], false))
		return api_error("The file already exists. Choose another name, or set overwrite")

	renderer = -1
	for (var i = 0; i < array_length(renderer_name_list); i++)
		if (renderer_name_list[i] = value_get_string(map[?"renderer"], "standard"))
			renderer = i
	
	if (renderer < 0)
		return api_error("The renderer must be quick, standard or realistic")

	// Same limit as the export popups
	if (renderer = e_renderer.REALISTIC && trial_version)
		return api_error("The realistic renderer is not available in the trial version")

	width = round(value_get_real(map[?"width"], project_video_width))
	height = round(value_get_real(map[?"height"], project_video_height))
	if (width < 1 || height < 1 || width > 8192 || height > 8192)
		return api_error("The width and height must be between 1 and 8192")

	camname = value_get_string(map[?"camera"])
	cam = null
	if (camname != "" && camname != "work")
	{
		cam = api_find_timeline(camname)
		if (cam = null)
			return null

		if (cam.type != e_tl_type.CAMERA)
			return api_error("The object is not a camera")
	}

	var startframe, endframe, fps;
	startframe = value_get_real(map[?"start"], 0)
	endframe = value_get_real(map[?"end"], timeline_length)
	fps = value_get_real(map[?"fps"], 30)

	if (movie && (startframe < 0 || endframe <= startframe))
		return api_error("There are no frames to render. Add keyframes, or set start and end")

	if (movie && (fps < 1 || fps > 240))
		return api_error("The frames per second must be between 1 and 240")

	directory_create_lib(filename_dir(fn))
	if (!directory_exists_lib(filename_dir(fn)))
		return api_error("The folder of the file could not be created")

	if (!movie)
		timeline_marker = max(0, round(value_get_real(map[?"frame"], timeline_marker)))

	api_select(null)
	api_seek(timeline_marker)

	// Restored after the render
	api_render_width = project_video_width
	api_render_height = project_video_height
	api_render_region_start = timeline_region_start
	api_render_region_end = timeline_region_end
	api_render_file = fn
	api_render_camera = cam
	api_render_camera_custom = (camname != "")
	api_render_active = true
	
	// Used by app_update_animate for the following frames
	if (api_render_camera_custom)
		timeline_camera = cam
	
	project_video_width = width
	project_video_height = height

	if (movie)
	{
		timeline_region_start = round(startframe)
		timeline_region_end = round(endframe)

		popup_exportmovie.format = string_replace(ext, ".", "")
		popup_exportmovie.framespersecond = round(fps)
		popup_exportmovie.renderer = renderer
		popup_exportmovie.include_audio = value_get_real(map[?"audio"], true)
		popup_exportmovie.remove_background = value_get_real(map[?"transparent"], false)
		popup_exportmovie.include_hidden = false
		action_toolbar_exportmovie_save(fn)
	}
	else
	{
		popup_exportimage.renderer = renderer
		popup_exportimage.remove_background = value_get_real(map[?"transparent"], false)
		popup_exportimage.include_hidden = false
		action_toolbar_exportimage_save(fn)
	}

	if (api_error_text != "")
		return null

	api_reply_start()
	json_save_var("file", json_string_encode(fn))
}
