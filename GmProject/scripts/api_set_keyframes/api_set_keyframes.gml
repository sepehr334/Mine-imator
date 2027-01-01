/// @desc Sets the values of an object on one or more frames.
/// @arg map

function api_set_keyframes(map)
{
	var tl, kflist, frames, kfpairs, previous;
	tl = api_get_timeline(map)
	if (tl = null)
		return null

	kflist = map[?"keyframes"]
	if (!ds_list_valid(kflist) || ds_list_size(kflist) = 0)
		return api_error("The list of keyframes is missing")

	// Check all keyframes before changing the project
	frames = []
	kfpairs = []
	for (var i = 0; i < ds_list_size(kflist); i++)
	{
		var kfmap, frame, pairs;
		kfmap = kflist[|i]
		if (!ds_map_valid(kfmap))
			return api_error("Every keyframe must be an object")

		frame = value_get_real(kfmap[?"frame"], null)
		if (frame = null || frame < 0 || frame > 1000000)
			return api_error("Every keyframe needs a frame number")

		pairs = api_parse_values(kfmap[?"values"])

		if (is_string(kfmap[?"transition"]))
			array_add(pairs, [ e_value.TRANSITION, api_parse_value(e_value.TRANSITION, kfmap[?"transition"]) ], false)

		if (api_error_text != "")
			return null

		if (array_length(pairs) = 0)
			return api_error("Every keyframe needs at least one value")

		array_add(frames, round(frame))
		array_add(kfpairs, pairs, false)
	}

	previous = timeline_marker

	for (var i = 0; i < array_length(frames); i++)
		api_apply_values(tl, kfpairs[i], frames[i])

	api_seek(previous)
	tl_update_list()

	api_reply_start()
	api_write_timeline(tl, "object")
}
