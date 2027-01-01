/// @desc Finds the object of a request, or one of its body parts.
/// @arg map

function api_get_timeline(map)
{
	var tl, partname, part;
	tl = api_find_timeline(map[?"id"])
	if (tl = null)
		return null

	partname = value_get_string(map[?"part"])
	if (partname = "")
		return tl

	part = null
	with (tl)
		part = tl_part_find(partname)

	if (part = null)
		return api_error("The object has no part named \"" + partname + "\"")

	return part
}
