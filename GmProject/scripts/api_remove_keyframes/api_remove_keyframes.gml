/// @arg map

function api_remove_keyframes(map)
{
	var tl, framelist, amount;
	tl = api_get_timeline(map)
	if (tl = null)
		return null

	framelist = map[?"frames"]
	if (!ds_list_valid(framelist))
		return api_error("The list of frames is missing")

	var removelist = [];
	amount = 0

	for (var k = 0; k < ds_list_size(tl.keyframe_list); k++)
	{
		var kf = tl.keyframe_list[|k];
		for (var f = 0; f < ds_list_size(framelist); f++)
		{
			if (framelist[|f] != kf.position)
				continue

			array_add(removelist, kf)
			amount++
			break
		}
	}

	if (amount = 0)
		return api_error("The object has no keyframes on these frames")

	api_select(null, removelist)
	action_tl_keyframes_remove()

	api_reply_start()
	json_save_var("removed", amount)
	api_write_timeline(tl, "object")
}
