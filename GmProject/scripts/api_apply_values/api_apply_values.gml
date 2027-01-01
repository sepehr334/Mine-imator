/// @desc Sets values of a timeline, on a keyframe if a frame is given or the timeline is animated.
/// @arg timeline
/// @arg pairs
/// @arg [frame]

function api_apply_values(tl, pairs, frame = null)
{
	if (frame != null)
	{
		api_seek(frame)

		if (!tl.animated)
			action_tl_keyframe_create(tl, timeline_marker)
	}

	if (array_length(pairs) = 0)
		return 0

	api_select(tl)
	tl_value_set_start(tl_value_set, false)

	for (var i = 0; i < array_length(pairs); i++)
	{
		var pair = pairs[i];
		tl_value_set(pair[0], pair[1], false)
	}

	tl_value_set_done()
	tl_update_length()
	app_update_tl_edit()
	project_update_counts()
}
