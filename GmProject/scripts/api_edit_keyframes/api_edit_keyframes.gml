/// @desc Moves, copies, scales or reverses keyframes in time, or changes their transition.
/// @arg map

function api_edit_keyframes(map)
{
	var tl, mode, startframe, endframe, offset, factor, times, trans, tls, amount, lastframe;
	tl = api_get_timeline(map)
	if (tl = null)
		return null
	
	mode = value_get_string(map[?"mode"])
	startframe = value_get_real(map[?"start"], 0)
	endframe = value_get_real(map[?"end"], 1000000)
	offset = round(value_get_real(map[?"offset"], 0))
	factor = value_get_real(map[?"factor"], 1)
	times = round(value_get_real(map[?"times"], 1))
	trans = value_get_string(map[?"transition"])
	
	if (mode != "move" && mode != "copy" && mode != "scale" && mode != "reverse" && mode != "transition")
		return api_error("The mode must be move, copy, scale, reverse or transition")
	
	if (mode = "transition")
		api_parse_value(e_value.TRANSITION, trans)
	
	if (mode = "copy" && (offset = 0 || times < 1 || times > 1000))
		return api_error("A copy needs an offset, and from 1 to 1000 times")
	
	if (mode = "scale" && (factor < 0.01 || factor > 100))
		return api_error("The factor must be from 0.01 to 100")
	
	if (api_error_text != "")
		return null
	
	tls = [ tl ]
	if (tl.part_list != null && value_get_real(map[?"include_parts"], true))
		for (var p = 0; p < ds_list_size(tl.part_list); p++)
			array_add(tls, tl.part_list[|p])
	
	// Read everything before changing the keyframes
	var edittl, editframe, editpairs;
	edittl = []
	editframe = []
	editpairs = []
	amount = 0
	lastframe = 0
	
	for (var i = 0; i < array_length(tls); i++)
	{
		var t = tls[i];
		for (var k = 0; k < ds_list_size(t.keyframe_list); k++)
			if (t.keyframe_list[|k].position >= startframe && t.keyframe_list[|k].position <= endframe)
				lastframe = max(lastframe, t.keyframe_list[|k].position)
	}
	
	for (var i = 0; i < array_length(tls); i++)
	{
		var t, vids, previoustrans;
		t = tls[i]
		vids = []
		previoustrans = "linear"
		
		for (var v = 0; v < e_value.amount; v++)
		{
			for (var k = 0; k < ds_list_size(t.keyframe_list); k++)
			{
				if (t.keyframe_list[|k].value[v] != t.value_default[v])
				{
					array_add(vids, v)
					break
				}
			}
		}
		
		for (var k = 0; k < ds_list_size(t.keyframe_list); k++)
		{
			var kf, pairs;
			kf = t.keyframe_list[|k]
			if (kf.position < startframe || kf.position > endframe)
				continue
			
			pairs = []
			if (mode = "transition")
				array_add(pairs, [ e_value.TRANSITION, trans ], false)
			else
			{
				for (var v = 0; v < array_length(vids); v++)
					if (vids[v] != e_value.TRANSITION)
						array_add(pairs, [ vids[v], kf.value[vids[v]] ], false)
				
				// The transition belongs to the time after a keyframe, so it moves to the other end when reversed
				var newtrans = kf.value[e_value.TRANSITION];
				if (mode = "reverse")
				{
					newtrans = previoustrans
					previoustrans = kf.value[e_value.TRANSITION]
					
					if (!string_contains(newtrans, "easeinout"))
					{
						if (string_contains(newtrans, "easein"))
							newtrans = string_replace(newtrans, "easein", "easeout")
						else
							newtrans = string_replace(newtrans, "easeout", "easein")
					}
				}
				
				array_add(pairs, [ e_value.TRANSITION, newtrans ], false)
			}
			
			array_add(edittl, t)
			array_add(editframe, kf.position)
			array_add(editpairs, pairs, false)
			amount++
		}
	}
	
	if (amount = 0)
		return api_error("There are no keyframes in this range")
	
	if (amount * times > 5000)
		return api_error("This would change too many keyframes at once")
	
	for (var i = 0; i < amount; i++)
		if (mode != "scale" && mode != "transition" && editframe[i] + offset < 0)
			return api_error("The keyframes can't be moved before frame 0")
	
	// Remove the keyframes that get another position
	if (mode = "move" || mode = "scale" || mode = "reverse")
	{
		var removelist = [];
		for (var i = 0; i < array_length(tls); i++)
		{
			var t = tls[i];
			for (var k = 0; k < ds_list_size(t.keyframe_list); k++)
				if (t.keyframe_list[|k].position >= startframe && t.keyframe_list[|k].position <= endframe)
					array_add(removelist, t.keyframe_list[|k])
		}
		api_select(null, removelist)
		action_tl_keyframes_remove()
	}
	else if (mode = "transition")
		times = 1
	
	var previous = timeline_marker;
	
	for (var c = 1; c <= (mode = "copy" ? times : 1); c++)
	{
		for (var i = 0; i < amount; i++)
		{
			var frame = editframe[i];
			if (mode = "move" || mode = "copy")
				frame += offset * c
			else if (mode = "scale")
				frame = startframe + (frame - startframe) * factor
			else if (mode = "reverse")
				frame = startframe + lastframe - frame
			
			api_apply_values(edittl[i], editpairs[i], round(frame))
		}
	}
	
	api_seek(previous)
	tl_update_length()
	tl_update_list()
	
	api_reply_start()
	json_save_var("changed", amount)
	api_write_timeline(tl, "object")
}
