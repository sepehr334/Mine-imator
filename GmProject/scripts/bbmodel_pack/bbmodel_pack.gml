/// @desc Gives every cube a place on a square texture. Returns false if it is too small.
/// @arg elements
/// @arg size

function bbmodel_pack(elements, size)
{
	var xx, yy, rowh;
	xx = 1
	yy = 1
	rowh = 0

	for (var i = 0; i < ds_list_size(elements); i++)
	{
		var element, key, from, to, dx, dy, dz, w, h;
		element = elements[|i]
		key = value_get_string(element[?"uuid"], string(i))
		if (is_undefined(bbmodel_element_map[?key]))
			continue

		from = bbmodel_get_vec3(element[?"from"])
		to = bbmodel_get_vec3(element[?"to"])
		dx = abs(to[X] - from[X])
		dy = abs(to[Y] - from[Y])
		dz = abs(to[Z] - from[Z])
		w = ceil(2 * (dx + dz)) + 1
		h = ceil(dz + dy) + 1

		if (xx + w > size)
		{
			xx = 1
			yy += rowh
			rowh = 0
		}

		if (xx + w > size || yy + h > size)
			return false

		bbmodel_place_map[?key] = vec2(xx, yy)
		xx += w
		rowh = max(rowh, h)
	}

	return true
}
