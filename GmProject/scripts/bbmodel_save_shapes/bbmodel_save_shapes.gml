/// @arg list
/// @arg origin

function bbmodel_save_shapes(list, origin)
{
	json_save_array_start("shapes")
	for (var i = 0; i < ds_list_size(list); i++)
	{
		if (!is_string(list[|i]) || is_undefined(bbmodel_element_map[?list[|i]]))
			continue

		var element, from, to, rot, pivot, place, start, stop, flip, low, high;
		element = bbmodel_element_map[?list[|i]]
		from = bbmodel_get_vec3(element[?"from"])
		to = bbmodel_get_vec3(element[?"to"])
		rot = bbmodel_get_vec3(element[?"rotation"])
		place = bbmodel_place_map[?list[|i]]
		flip = false
		low = vec3(0)
		high = vec3(0)
		for (var a = X; a <= Z; a++)
		{
			low[a] = min(from[a], to[a])
			high[a] = max(from[a], to[a])
			if (to[a] < from[a])
				flip = !flip
		}

		var turned = (rot[X] != 0 || rot[Y] != 0 || rot[Z] != 0);
		if (turned)
			pivot = bbmodel_get_vec3(element[?"origin"])
		else
			pivot = vec3((low[X] + high[X]) / 2, (low[Y] + high[Y]) / 2, (low[Z] + high[Z]) / 2)

		// X and Z are turned around, so the corners change places
		start = vec3(-(high[X] - pivot[X]), low[Y] - pivot[Y], -(high[Z] - pivot[Z]))
		stop = vec3(-(low[X] - pivot[X]), high[Y] - pivot[Y], -(low[Z] - pivot[Z]))

		json_save_object_start()
		json_save_var("type", "block")
		bbmodel_save_array("from", start)
		bbmodel_save_array("to", stop)
		bbmodel_save_array("uv", vec2(place[X] + high[Z] - low[Z], place[Y] + high[Z] - low[Z]))
		bbmodel_save_array("position", bbmodel_get_position(vec3_sub(pivot, origin)))
		if (turned)
			bbmodel_save_array("rotation", bbmodel_get_rotation(rot))
		if (value_get_real(element[?"inflate"], 0) != 0)
			json_save_var("inflate", value_get_real(element[?"inflate"], 0))
		if (flip)
			json_save_var_bool("invert", true)
		json_save_object_done()
	}
	json_save_array_done()
}
