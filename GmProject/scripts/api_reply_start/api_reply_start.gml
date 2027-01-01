/// @desc Starts writing the answer to the current request. Must be called after the requested change is done.

function api_reply_start()
{
	json_save_start("")
	json_save_object_start()
	api_reply_active = true
}
