/// @desc Moves the timeline marker and starts or stops playback.
/// @arg map

function api_timeline(map)
{
	var frame, play;
	frame = value_get_real(map[?"frame"], null)
	play = value_get_real(map[?"playing"], null)

	if (frame != null)
		api_seek(frame)

	if (play != null)
	{
		if (play && !timeline_playing)
			action_tl_play()
		else if (!play)
			action_tl_play_break()
	}

	api_reply_start()
	json_save_var("frame", timeline_marker)
	json_save_var_bool("playing", timeline_playing)
}
