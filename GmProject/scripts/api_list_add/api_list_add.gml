/// @desc Writes a name to the current array if it matches the search.
/// @arg name
/// @arg search
/// @arg amount
/// @arg limit

function api_list_add(name, search, amount, limit)
{
	if (search != "" && !string_contains(string_lower(name), search))
		return amount

	if (amount < limit)
		json_save_array_value(json_string_encode(name))

	return amount + 1
}
