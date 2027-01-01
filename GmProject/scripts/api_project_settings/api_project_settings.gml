/// @arg map

function api_project_settings(map)
{
	var width, height, tempo;
	width = value_get_real(map[?"width"], project_video_width)
	height = value_get_real(map[?"height"], project_video_height)
	tempo = value_get_real(map[?"tempo"], project_tempo)

	if (width < 1 || height < 1 || width > 8192 || height > 8192)
		return api_error("The width and height must be between 1 and 8192")

	if (tempo < 1 || tempo > 240)
		return api_error("The tempo must be between 1 and 240")

	if (width != project_video_width || height != project_video_height)
	{
		var keepratio = project_video_keep_aspect_ratio;
		project_video_keep_aspect_ratio = false

		if (width != project_video_width)
			action_project_video_width(round(width), false)

		if (height != project_video_height)
			action_project_video_height(round(height), false)

		project_video_keep_aspect_ratio = keepratio
		project_video_template = find_videotemplate(project_video_width, project_video_height)
	}

	if (tempo != project_tempo)
		action_project_tempo(round(tempo), false)
}
