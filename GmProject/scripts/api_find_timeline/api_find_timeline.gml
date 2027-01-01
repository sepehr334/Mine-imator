/// @desc Finds a timeline by ID or by a unique name.
/// @arg key

function api_find_timeline(key)
{
	if (!is_string(key) || key = "")
		return api_error("The id of an object is missing")

	with (obj_timeline)
		if (save_id = key && !delete_ready)
			return id

	var found, amount;
	found = null
	amount = 0

	with (obj_timeline)
	{
		if (delete_ready || part_of != null || (name != key && display_name != key))
			continue

		found = id
		amount++
	}

	if (amount = 0)
		return api_error("No object has the id or name \"" + key + "\"")

	if (amount > 1)
		return api_error("Several objects are named \"" + key + "\", use the id instead")

	return found
}
